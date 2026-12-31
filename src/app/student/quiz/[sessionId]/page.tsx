"use client";

import { Suspense } from "react";
import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { getPusherClient } from "@/lib/pusher-client";
import { createViolationQueue } from "@/lib/violation-queue";
import { formatTime, shuffleArray } from "@/lib/utils";

interface Option {
  id: string;
  text: string;
}

interface Question {
  id: string;
  type: string;
  text: string;
  points?: number;
  options: Option[];
}

interface SessionData {
  id: string;
  code: string;
  status: string;
  resumeData: {
    timeLeft: number;
    lastQuestionIndex: number;
    timerEndsAt: string | null;
    isFinished?: boolean;
    alreadyCompleted?: boolean;
    score?: number | null;
    answers?: { questionId: string; answerText: string }[];
  } | null;
  quiz: {
    title: string;
    duration: number;
    timerType: string;
    activeQuestionCount: number;
    randomizeQuestions: boolean;
    randomizeAnswers: boolean;
    antiCheatEnabled: boolean;
    allowSkip: boolean;
    questions: Question[];
  };
}

const QUESTION_TYPE_LABELS: Record<string, string> = {
  MCQ: "Multiple Choice",
  TRUE_FALSE: "True or False",
  SHORT_ANSWER: "Short Answer",
  MATH: "Math Problem",
};

const ANSWERS_PER_CHECKPOINT = 5;
const CHECKPOINT_INTERVAL_MS = 15_000;

interface StoredCheckpoint {
  answers: [string, string][];
  lastQuestionIndex: number | null;
  finishRequested?: boolean;
}

function getTimeLeftFromEndsAt(timerEndsAt: string | null, fallback: number) {
  if (!timerEndsAt) {
    return fallback;
  }

  return Math.max(0, Math.ceil((new Date(timerEndsAt).getTime() - Date.now()) / 1000));
}

function StudentQuizContent() {
  const params = useParams();
  const sessionId = params.sessionId as string;
  const searchParams = useSearchParams();
  const participantId = searchParams.get("participantId") ?? "";

  const [sessionData, setSessionData] = useState<SessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<"waiting" | "active" | "finished">("waiting");
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const currentIndexRef = useRef(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [perQuestionTimeLeft, setPerQuestionTimeLeft] = useState(0);
  const [timerEndsAt, setTimerEndsAt] = useState<string | null>(null);
  const [warningVisible, setWarningVisible] = useState(false);
  const [warningCount, setWarningCount] = useState(0);
  const [score, setScore] = useState<number | null>(null);
  const [alreadyCompleted, setAlreadyCompleted] = useState(false);
  const isSubmittingRef = useRef(false);
  const hasFinishedRef = useRef(false);
  const timeWarningShownRef = useRef(false);
  const questionsInitializedRef = useRef(false);
  const questionTimerRemainingRef = useRef<Record<string, number>>({});
  const pendingResumeIndexRef = useRef<number | null>(null);
  const pendingAnswersRef = useRef<Map<string, string>>(new Map());
  const inFlightAnswersRef = useRef<Map<string, string>>(new Map());
  const savedAnswersRef = useRef<Map<string, string>>(new Map());
  const checkpointTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checkpointFlushPromiseRef = useRef<Promise<boolean> | null>(null);
  const checkpointFlushRequestedRef = useRef(false);
  const pendingFinalizationRef = useRef(false);
  const checkpointBackoffUntilRef = useRef(0);
  const submitQuizRef = useRef<() => void>(() => {});
  const focusLostRef = useRef(false); // tracks focus state without stale-closure risk
  const antiCheatEnabledRef = useRef(false); // mirrors sessionData.quiz.antiCheatEnabled as a ref
  const [showTimeWarning, setShowTimeWarning] = useState(false);
  const [focusLost, setFocusLost] = useState(false);
  const [isFullscreenActive, setIsFullscreenActive] = useState(false);
  const [secureModeError, setSecureModeError] = useState<string | null>(null);
  const [answerSaveError, setAnswerSaveError] = useState<string | null>(null);

  function navigateToQuestion(index: number) {
    currentIndexRef.current = index;
    setCurrentIndex(index);
  }

  // iOS (iPhone / iPad) does not support the Fullscreen API at all.
  // In PWA / standalone mode (opened from Add-to-Home-Screen), the browser chrome
  // is hidden and the app runs fullscreen natively — detectable via navigator.standalone.
  const [isIOS] = useState<boolean>(() => {
    if (typeof navigator === "undefined") return false;
    return (
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      // iPadOS 13+ reports itself as MacIntel with touch points
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
    );
  });
  // navigator.standalone is an iOS Safari–only property: true when the page was
  // launched from an Add-to-Home-Screen shortcut (i.e. real fullscreen mode).
  const [isStandalone] = useState<boolean>(() => {
    if (typeof navigator === "undefined") return false;
    return (navigator as { standalone?: boolean }).standalone === true;
  });
  const [lockedQuestionIds, setLockedQuestionIds] = useState<Set<string>>(new Set());

  // Restore timer state from sessionStorage on mount — prevents timer flash on refresh
  useEffect(() => {
    if (!participantId) return;
    const cached = sessionStorage.getItem(`timerEndsAt:${participantId}`);
    if (cached) {
      setTimerEndsAt(cached);
      setTimeLeft(getTimeLeftFromEndsAt(cached, 0));
    }
    const lockedRaw = sessionStorage.getItem(`qtimerLocked:${participantId}`);
    if (lockedRaw) {
      try { setLockedQuestionIds(new Set(JSON.parse(lockedRaw))); } catch { /* ignore */ }
    }
    const checkpointRaw = sessionStorage.getItem(`answerCheckpoint:${participantId}`);
    if (checkpointRaw) {
      try {
        const stored = JSON.parse(checkpointRaw) as StoredCheckpoint;
        if (Array.isArray(stored.answers)) {
          pendingAnswersRef.current = new Map(
            stored.answers.filter((entry): entry is [string, string] =>
              Array.isArray(entry) &&
              typeof entry[0] === "string" &&
              typeof entry[1] === "string"
            ),
          );
          setAnswers(Object.fromEntries(pendingAnswersRef.current));
        }
        if (
          Number.isInteger(stored.lastQuestionIndex) &&
          (stored.lastQuestionIndex ?? -1) >= 0
        ) {
          pendingResumeIndexRef.current = stored.lastQuestionIndex;
        }
        pendingFinalizationRef.current = stored.finishRequested === true;
      } catch (error) {
        console.warn("Discarding an invalid local quiz checkpoint", error);
        sessionStorage.removeItem(`answerCheckpoint:${participantId}`);
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch session data
  const fetchSession = useCallback(async () => {
    // Never reset the UI once the student has submitted
    if (hasFinishedRef.current) return;

    const res = await fetch(`/api/sessions/${sessionId}/student`);
    if (res.ok) {
      const data: SessionData = await res.json();
      setSessionData(data);

      if (data.status === "ACTIVE") {
        // If participant already submitted, show finished screen — never re-enter the quiz
        if (data.resumeData?.isFinished) {
          hasFinishedRef.current = true;
          setAlreadyCompleted(Boolean(data.resumeData?.alreadyCompleted));
          if (data.resumeData.score !== undefined && data.resumeData.score !== null) {
            setScore(data.resumeData.score);
          }
          setStatus("finished");
          setLoading(false);
          return;
        }

        setAlreadyCompleted(false);

        // Initialize questions only once per page load — re-fetching on tab switch
        // must not re-shuffle, otherwise answers map to wrong questions
        if (!questionsInitializedRef.current) {
          let qs = data.quiz.questions;
          if (data.quiz.randomizeQuestions) qs = shuffleArray(qs);
          if (data.quiz.randomizeAnswers) {
            qs = qs.map((q) => ({
              ...q,
              options: shuffleArray(q.options),
            }));
          }
          // Remove isCorrect from options sent to client
          qs = qs.map((q) => ({
            ...q,
            options: q.options.map(({ id, text }) => ({ id, text })),
          }));
          questionsInitializedRef.current = true;
          setQuestions(qs);
          const serverAnswers = Object.fromEntries(
            (data.resumeData?.answers ?? []).map((answer) => [
              answer.questionId,
              answer.answerText,
            ]),
          );
          for (const [questionId, answerText] of Object.entries(serverAnswers)) {
            savedAnswersRef.current.set(questionId, answerText);
          }
          setAnswers({
            ...serverAnswers,
            ...Object.fromEntries(pendingAnswersRef.current),
          });

          // Resume: jump back to where the student left off
          const resumeIndex = pendingResumeIndexRef.current
            ?? data.resumeData?.lastQuestionIndex
            ?? 0;
          navigateToQuestion(Math.min(resumeIndex, qs.length - 1));
        }

        setStatus("active");

        // Always re-sync timer — returning from a tab switch must show correct remaining time
        const serverTimeLeft = data.resumeData?.timeLeft ?? data.quiz.duration;
        const nextTimerEndsAt = data.resumeData?.timerEndsAt ?? null;
        setTimerEndsAt(nextTimerEndsAt);
        setTimeLeft(getTimeLeftFromEndsAt(nextTimerEndsAt, serverTimeLeft));
        // Cache for instant display on next refresh (prevents 0-flash)
        if (nextTimerEndsAt && participantId) {
          sessionStorage.setItem(`timerEndsAt:${participantId}`, nextTimerEndsAt);
        }
      } else if (data.status === "ENDED") {
        if (data.resumeData?.isFinished) {
          hasFinishedRef.current = true;
          setAlreadyCompleted(Boolean(data.resumeData.alreadyCompleted));
          setScore(data.resumeData.score ?? null);
          setStatus("finished");
        } else {
          submitQuizRef.current();
        }
      }
    }
    setLoading(false);
  }, [participantId, sessionId]);

  useEffect(() => {
    fetchSession();
  }, [fetchSession]);

  const syncSessionState = useCallback(async () => {
    if (hasFinishedRef.current) return;
    const res = await fetch(`/api/sessions/${sessionId}/state`, { cache: "no-store" });
    if (!res.ok) return;

    const data: Pick<SessionData, "status" | "resumeData"> = await res.json();
    if (data.resumeData?.isFinished) {
      hasFinishedRef.current = true;
      setAlreadyCompleted(Boolean(data.resumeData.alreadyCompleted));
      setScore(data.resumeData.score ?? null);
      setStatus("finished");
      return;
    }
    if (data.status === "ENDED") {
      submitQuizRef.current();
      return;
    }
    if (data.status !== "ACTIVE" || !data.resumeData) return;

    setStatus("active");
    setTimerEndsAt(data.resumeData.timerEndsAt);
    setTimeLeft(getTimeLeftFromEndsAt(data.resumeData.timerEndsAt, data.resumeData.timeLeft));
    if (data.resumeData.timerEndsAt) {
      sessionStorage.setItem(`timerEndsAt:${participantId}`, data.resumeData.timerEndsAt);
    }
  }, [participantId, sessionId]);

  useEffect(() => {
    const syncFromServer = () => {
      if (!document.hidden) void syncSessionState();
    };

    document.addEventListener("visibilitychange", syncFromServer);
    window.addEventListener("focus", syncFromServer);

    return () => {
      document.removeEventListener("visibilitychange", syncFromServer);
      window.removeEventListener("focus", syncFromServer);
    };
  }, [syncSessionState]);

  // Listen for session status changes
  useEffect(() => {
    const pusher = getPusherClient();
    const channel = pusher.subscribe(`session-${sessionId}`);

    channel.bind("session-status", (data: { status: string }) => {
      if (data.status === "ACTIVE") {
        fetchSession();
      } else if (data.status === "ENDED") {
        submitQuizRef.current();
      }
    });

    return () => {
      channel.unbind_all();
      pusher.unsubscribe(`session-${sessionId}`);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  // Warn before closing/refreshing the browser while quiz is active
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasFinishedRef.current) return;
      e.preventDefault();
      // Modern browsers show their own generic message; setting returnValue
      // triggers the dialog in all supported environments.
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [])

  // Timer (PER_QUIZ only — PER_QUESTION handled separately below)
  useEffect(() => {
    if (status !== "active") return;
    if (sessionData?.quiz.timerType === "PER_QUESTION") return;

    if (!timerEndsAt) {
      if (timeLeft <= 0) return;

      const interval = setInterval(() => {
        setTimeLeft((t) => {
          if (t <= 1) {
            clearInterval(interval);
            submitQuizRef.current();
            return 0;
          }
          return t - 1;
        });
      }, 1000);

      return () => clearInterval(interval);
    }

    const syncCountdown = () => {
      const nextTimeLeft = getTimeLeftFromEndsAt(timerEndsAt, 0);
      setTimeLeft(nextTimeLeft);

      if (nextTimeLeft <= 0) {
        submitQuizRef.current();
      }
    };

    syncCountdown();

    const interval = setInterval(() => {
      syncCountdown();
    }, 1000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, timerEndsAt]);

  // PER_QUESTION timer — pauses when student navigates away, resumes when they return
  useEffect(() => {
    if (status !== "active" || sessionData?.quiz.timerType !== "PER_QUESTION") return;
    const duration = sessionData.quiz.duration;
    if (!duration) return;

    const question = questions[currentIndex];
    if (!question) return;

    const qid = question.id;
    const storageKey = `qtimer:${participantId}:${qid}`;
    // Initialize remaining — prefer sessionStorage (survives refresh) then in-memory ref, then full duration
    if (questionTimerRemainingRef.current[qid] === undefined) {
      const stored = sessionStorage.getItem(storageKey);
      questionTimerRemainingRef.current[qid] = stored ? parseInt(stored, 10) : duration;
    }

    let remaining = questionTimerRemainingRef.current[qid];
    setPerQuestionTimeLeft(Math.max(0, remaining));

    const interval = setInterval(() => {
      remaining -= 1;
      questionTimerRemainingRef.current[qid] = remaining;
      sessionStorage.setItem(storageKey, String(remaining));
      setPerQuestionTimeLeft(Math.max(0, remaining));
      if (remaining <= 0) {
        clearInterval(interval);
        // Lock this question — student cannot navigate back to it
        setLockedQuestionIds((prev) => {
          const next = new Set(prev);
          next.add(qid);
          if (participantId) {
            sessionStorage.setItem(`qtimerLocked:${participantId}`, JSON.stringify([...next]));
          }
          return next;
        });
        if (currentIndex < questions.length - 1) {
          const next = currentIndex + 1;
          navigateToQuestion(next);
          persistQuestionIndex(next);
        } else {
          submitQuizRef.current();
        }
      }
    }, 1000);

    // Cleanup runs when currentIndex changes — stops the interval, remaining already saved
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, status]);

  // 1-minute time warning — fires once when timeLeft first drops to ≤ 60s
  useEffect(() => {
    if (status === "active" && timeLeft <= 60 && timeLeft > 0 && !timeWarningShownRef.current) {
      timeWarningShownRef.current = true;
      setShowTimeWarning(true);
      const t = setTimeout(() => setShowTimeWarning(false), 8000);
      return () => clearTimeout(t);
    }
  }, [timeLeft, status]);

  // ========================
  // ANTI-CHEAT ENGINE
  // ========================

  // Keep a ref in sync with sessionData so anti-cheat effects don't need
  // sessionData in their deps — without this, every fetchSession() call (triggered
  // by Pusher events) tears down and re-registers all event listeners, creating
  // a brief window where focus-loss events are silently dropped.
  useEffect(() => {
    antiCheatEnabledRef.current = Boolean(sessionData?.quiz.antiCheatEnabled);
  }, [sessionData?.quiz.antiCheatEnabled]);

  // Helper — fire-and-forget violation POST.  Uses participantId / sessionId
  // directly (both are stable URL params, not React state) so there is no
  // stale-closure risk regardless of when the callback is invoked.
  const violationQueueRef = useRef<ReturnType<typeof createViolationQueue> | null>(null);
  const postViolation = useCallback(
    (type: string) => {
      if (!participantId || !sessionId) return;
      if (!violationQueueRef.current) {
        violationQueueRef.current = createViolationQueue((types) => {
          fetch("/api/violations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ participantId, sessionId, types }),
            keepalive: true,
          }).catch(() => {});
        });
      }
      violationQueueRef.current.push(type);
    },
    [participantId, sessionId]
  );

  // Flush any queued violations when the page is hidden or closed.
  useEffect(() => {
    const flush = () => violationQueueRef.current?.flush();
    document.addEventListener("visibilitychange", flush);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", flush);
      window.removeEventListener("pagehide", flush);
    };
  }, []);

  // 1. Fullscreen enforcement — every exit immediately triggers a violation.
  // Deps: only [status, postViolation, isIOS].  antiCheatEnabled is read from a
  // ref at call-time so this effect is NOT re-registered on every fetchSession().
  useEffect(() => {
    if (status !== "active") return;

    // iOS does not support the Fullscreen API.
    // In standalone mode (opened from Home Screen) the browser chrome is hidden
    // so the app is effectively fullscreen — mark it as active.
    // If not in standalone, the guide overlay will instruct the student to install the PWA.
    if (isIOS) {
      if (isStandalone) setIsFullscreenActive(true);
      return;
    }

    setIsFullscreenActive(Boolean(document.fullscreenElement));

    const handleFullscreenChange = () => {
      const fullscreenNowActive = Boolean(document.fullscreenElement);
      setIsFullscreenActive(fullscreenNowActive);

      if (fullscreenNowActive) {
        setSecureModeError(null);
        focusLostRef.current = false;
        setFocusLost(false);
        setWarningVisible(false);
        return;
      }

      if (!antiCheatEnabledRef.current) return;
      if (!isSubmittingRef.current) {
        setWarningVisible(true);
        setFocusLost(true);
        setWarningCount((c) => c + 1);
        postViolation("FULLSCREEN_EXIT");
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, [status, postViolation, isIOS, isStandalone]);

  // 2. Tab switch / focus-loss shield — every focus-loss event reported immediately.
  // Registered once when status becomes "active"; antiCheatEnabled checked at call-time.
  useEffect(() => {
    if (status !== "active") return;

    const triggerFocusLoss = () => {
      if (!antiCheatEnabledRef.current) return;
      if (isSubmittingRef.current) return;
      if (!focusLostRef.current) {
        focusLostRef.current = true;
        setFocusLost(true);
        setWarningCount((c) => c + 1);
        postViolation("TAB_SWITCH");
      }
    };

    const restoreFocus = () => {
      focusLostRef.current = false;
      setFocusLost(false);
    };

    const handleVisibility = () => {
      if (document.hidden) triggerFocusLoss();
      else restoreFocus();
    };

    const handleBlur = () => { triggerFocusLoss(); };
    const handleFocus = () => { restoreFocus(); };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);

    // Polling fallback — catches mobile browsers that don't fire blur/visibilitychange reliably.
    const focusPoll = setInterval(() => {
      if (isSubmittingRef.current || document.hidden) return;
      if (!document.hasFocus()) triggerFocusLoss();
    }, 500);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
      clearInterval(focusPoll);
    };
  }, [status, postViolation]);

  // 3. Copy-paste prevention
  useEffect(() => {
    if (status !== "active") return;

    const prevent = (e: ClipboardEvent) => {
      if (!antiCheatEnabledRef.current) return;
      e.preventDefault();
      postViolation("COPY_PASTE");
    };

    document.addEventListener("copy", prevent);
    document.addEventListener("paste", prevent);
    document.addEventListener("cut", prevent);
    return () => {
      document.removeEventListener("copy", prevent);
      document.removeEventListener("paste", prevent);
      document.removeEventListener("cut", prevent);
    };
  }, [status, postViolation]);

  // 4. Screenshot prevention — removed (browser APIs cannot block OS-level screenshots)

  const persistCheckpointDraft = useCallback(() => {
    if (!participantId) return;

    const draftAnswers = new Map([
      ...inFlightAnswersRef.current,
      ...pendingAnswersRef.current,
    ]);
    if (
      draftAnswers.size === 0 &&
      pendingResumeIndexRef.current === null &&
      !pendingFinalizationRef.current
    ) {
      sessionStorage.removeItem(`answerCheckpoint:${participantId}`);
      return;
    }

    const draft: StoredCheckpoint = {
      answers: [...draftAnswers],
      lastQuestionIndex: pendingResumeIndexRef.current,
      finishRequested: pendingFinalizationRef.current,
    };
    try {
      sessionStorage.setItem(
        `answerCheckpoint:${participantId}`,
        JSON.stringify(draft),
      );
    } catch (error) {
      console.error("Could not cache the quiz checkpoint", error);
      setAnswerSaveError(
        "This browser could not save a local recovery copy. Keep the quiz open until the checkpoint succeeds.",
      );
    }
  }, [participantId]);

  const flushCheckpoint = useCallback(async (
    options: { keepalive?: boolean; finish?: boolean } = {},
  ) => {
    if (!participantId) return false;

    if (options.finish) {
      pendingFinalizationRef.current = true;
    }
    checkpointFlushRequestedRef.current = true;
    persistCheckpointDraft();

    if (checkpointFlushPromiseRef.current) {
      return checkpointFlushPromiseRef.current;
    }

    const flushPromise = (async () => {
      while (true) {
        checkpointFlushRequestedRef.current = false;
        const finish = pendingFinalizationRef.current;
        if (
          pendingAnswersRef.current.size === 0 &&
          pendingResumeIndexRef.current === null &&
          !finish
        ) {
          return true;
        }

        const allPendingAnswers = [...pendingAnswersRef.current.entries()];
        const batch = finish
          ? allPendingAnswers
          : allPendingAnswers.slice(0, ANSWERS_PER_CHECKPOINT);
        const lastQuestionIndex = pendingResumeIndexRef.current;
        for (const [questionId, answerText] of batch) {
          pendingAnswersRef.current.delete(questionId);
          inFlightAnswersRef.current.set(questionId, answerText);
        }
        persistCheckpointDraft();

        let saved = false;
        try {
          const res = await fetch("/api/answers", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              participantId,
              answers: batch.map(([questionId, answerText]) => ({
                questionId,
                answerText,
              })),
              ...(lastQuestionIndex === null ? {} : { lastQuestionIndex }),
              ...(finish ? { finish: true } : {}),
            }),
            keepalive: options.keepalive,
          });
          if (!res.ok) {
            const payload = await res.json().catch(() => null);
            throw new Error(payload?.error || "Answers could not be saved.");
          }

          const checkpoint = await res.json() as { score?: number };
          for (const [questionId, answerText] of batch) {
            savedAnswersRef.current.set(questionId, answerText);
          }
          if (
            lastQuestionIndex !== null &&
            pendingResumeIndexRef.current === lastQuestionIndex
          ) {
            pendingResumeIndexRef.current = null;
          }
          if (finish) {
            pendingFinalizationRef.current = false;
            if (typeof checkpoint.score === "number") {
              setScore(checkpoint.score);
            }
          }
          setAnswerSaveError(null);
          checkpointBackoffUntilRef.current = 0;
          saved = true;
        } catch (error) {
          for (const [questionId, answerText] of batch) {
            if (!pendingAnswersRef.current.has(questionId)) {
              pendingAnswersRef.current.set(questionId, answerText);
            }
          }
          setAnswerSaveError(
            error instanceof Error ? error.message : "Answers could not be saved.",
          );
          checkpointBackoffUntilRef.current = Date.now() + CHECKPOINT_INTERVAL_MS;
        } finally {
          for (const [questionId, answerText] of batch) {
            if (inFlightAnswersRef.current.get(questionId) === answerText) {
              inFlightAnswersRef.current.delete(questionId);
            }
          }
          persistCheckpointDraft();
        }

        if (!saved) {
          if (
            pendingFinalizationRef.current &&
            !checkpointTimerRef.current
          ) {
            checkpointTimerRef.current = setTimeout(() => {
              checkpointTimerRef.current = null;
              submitQuizRef.current();
            }, CHECKPOINT_INTERVAL_MS);
          } else if (
            !checkpointTimerRef.current &&
            (pendingAnswersRef.current.size > 0 ||
              pendingResumeIndexRef.current !== null)
          ) {
            checkpointTimerRef.current = setTimeout(() => {
              checkpointTimerRef.current = null;
              checkpointBackoffUntilRef.current = 0;
              void flushCheckpoint();
            }, CHECKPOINT_INTERVAL_MS);
          }
          return false;
        }

        if (finish) return true;
        if (
          pendingFinalizationRef.current ||
          (checkpointFlushRequestedRef.current &&
            pendingAnswersRef.current.size >= ANSWERS_PER_CHECKPOINT)
        ) {
          continue;
        }
        if (
          !checkpointTimerRef.current &&
          (pendingAnswersRef.current.size > 0 ||
            pendingResumeIndexRef.current !== null)
        ) {
          const delay = pendingAnswersRef.current.size >= ANSWERS_PER_CHECKPOINT
            ? 0
            : CHECKPOINT_INTERVAL_MS;
          checkpointTimerRef.current = setTimeout(() => {
            checkpointTimerRef.current = null;
            void flushCheckpoint();
          }, delay);
        }
        return true;
      }
    })();

    checkpointFlushPromiseRef.current = flushPromise;
    try {
      return await flushPromise;
    } finally {
      checkpointFlushPromiseRef.current = null;
    }
  }, [participantId, persistCheckpointDraft]);

  const persistQuestionIndex = useCallback((index: number) => {
    if (!participantId) return;

    pendingResumeIndexRef.current = index;
    persistCheckpointDraft();
    if (!checkpointTimerRef.current) {
      checkpointTimerRef.current = setTimeout(() => {
        checkpointTimerRef.current = null;
        void flushCheckpoint();
      }, CHECKPOINT_INTERVAL_MS);
    }
  }, [flushCheckpoint, participantId, persistCheckpointDraft]);

  const queueAnswer = useCallback((questionId: string, answerText: string) => {
    const inFlightAnswer = inFlightAnswersRef.current.get(questionId);
    if (inFlightAnswer === answerText) {
      pendingAnswersRef.current.delete(questionId);
      persistCheckpointDraft();
      return;
    }
    if (
      savedAnswersRef.current.get(questionId) === answerText &&
      !inFlightAnswer
    ) {
      pendingAnswersRef.current.delete(questionId);
      persistCheckpointDraft();
      return;
    }

    pendingAnswersRef.current.set(questionId, answerText);
    persistCheckpointDraft();
    setAnswerSaveError(null);
    if (Date.now() < checkpointBackoffUntilRef.current) {
      return;
    }
    if (pendingAnswersRef.current.size >= ANSWERS_PER_CHECKPOINT) {
      if (checkpointTimerRef.current) {
        clearTimeout(checkpointTimerRef.current);
        checkpointTimerRef.current = null;
      }
      void flushCheckpoint();
    } else if (!checkpointTimerRef.current) {
      checkpointTimerRef.current = setTimeout(() => {
        checkpointTimerRef.current = null;
        checkpointBackoffUntilRef.current = 0;
        void flushCheckpoint();
      }, CHECKPOINT_INTERVAL_MS);
    }
  }, [flushCheckpoint, persistCheckpointDraft]);

  useEffect(() => {
    const flushOnExit = () => {
      if (checkpointTimerRef.current) {
        clearTimeout(checkpointTimerRef.current);
        checkpointTimerRef.current = null;
      }
      void flushCheckpoint({ keepalive: true });
    };
    const flushOnHide = () => {
      if (document.hidden) flushOnExit();
    };

    window.addEventListener("pagehide", flushOnExit);
    document.addEventListener("visibilitychange", flushOnHide);
    return () => {
      window.removeEventListener("pagehide", flushOnExit);
      document.removeEventListener("visibilitychange", flushOnHide);
      if (checkpointTimerRef.current) {
        clearTimeout(checkpointTimerRef.current);
        checkpointTimerRef.current = null;
      }
      void flushCheckpoint({ keepalive: true });
    };
  }, [flushCheckpoint]);

  useEffect(() => {
    if (
      status !== "active" ||
      checkpointTimerRef.current ||
      (pendingAnswersRef.current.size === 0 &&
        pendingResumeIndexRef.current === null)
    ) {
      return;
    }

    checkpointTimerRef.current = setTimeout(() => {
      checkpointTimerRef.current = null;
      void flushCheckpoint();
    }, CHECKPOINT_INTERVAL_MS);
    return () => {
      if (checkpointTimerRef.current) {
        clearTimeout(checkpointTimerRef.current);
        checkpointTimerRef.current = null;
      }
    };
  }, [flushCheckpoint, status]);

  // Handle answer selection
  function handleAnswer(questionId: string, answerText: string) {
    if (hasFinishedRef.current) return;
    setAnswers((prev) => ({ ...prev, [questionId]: answerText }));
    queueAnswer(questionId, answerText);
  }

  async function persistCurrentAnswer(question: Question | undefined) {
    if (!question) return;
    const rawAnswer = answers[question.id];
    const answerText = question.type === "SHORT_ANSWER" ? rawAnswer?.trim() : rawAnswer;
    if (!answerText) return;
    queueAnswer(question.id, answerText);
  }

  // Submit quiz
  const handleSubmitQuiz = useCallback(async () => {
    if (isSubmittingRef.current || hasFinishedRef.current) return;
    isSubmittingRef.current = true;
    hasFinishedRef.current = true;
    pendingFinalizationRef.current = true;
    persistQuestionIndex(currentIndexRef.current);
    persistCheckpointDraft();
    if (checkpointTimerRef.current) {
      clearTimeout(checkpointTimerRef.current);
      checkpointTimerRef.current = null;
    }
    const answersSaved = await flushCheckpoint({ finish: true });
    if (!answersSaved) {
      hasFinishedRef.current = false;
      isSubmittingRef.current = false;
      return;
    }

    // Clean up persisted timer data from sessionStorage
    if (participantId) {
      const keysToRemove: string[] = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (key && key.startsWith(`qtimer:${participantId}:`)) keysToRemove.push(key);
      }
      keysToRemove.forEach((k) => sessionStorage.removeItem(k));
      sessionStorage.removeItem(`timerEndsAt:${participantId}`);
      sessionStorage.removeItem(`qtimerLocked:${participantId}`);
      sessionStorage.removeItem(`answerCheckpoint:${participantId}`);
    }

    // Exit fullscreen
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }

    setStatus("finished");
  }, [flushCheckpoint, participantId, persistCheckpointDraft, persistQuestionIndex]);

  useEffect(() => {
    submitQuizRef.current = () => {
      void handleSubmitQuiz();
    };
    return () => {
      submitQuizRef.current = () => {};
    };
  }, [handleSubmitQuiz]);

  useEffect(() => {
    if (
      pendingFinalizationRef.current &&
      sessionData &&
      status !== "finished" &&
      !isSubmittingRef.current
    ) {
      submitQuizRef.current();
    }
  }, [sessionData, status]);

  async function enterSecureMode() {
    setSecureModeError(null);

    // iOS does not support requestFullscreen.
    // In standalone mode, the app is already fullscreen — just clear any warnings.
    if (isIOS) {
      if (isStandalone) {
        setIsFullscreenActive(true);
        focusLostRef.current = false;
        setFocusLost(false);
        setWarningVisible(false);
      }
      return;
    }

    if (typeof document.documentElement.requestFullscreen !== "function") {
      setSecureModeError("This browser does not support Premium Mode fullscreen.");
      return;
    }

    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
      setIsFullscreenActive(Boolean(document.fullscreenElement));
      focusLostRef.current = false;
      setFocusLost(false);
      setWarningVisible(false);
    } catch {
      setIsFullscreenActive(Boolean(document.fullscreenElement));
      setSecureModeError("Premium Mode was blocked. Tap again and allow fullscreen to continue the quiz.");
    }
  }

  function handleReenterFullscreen() {
    void enterSecureMode();
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted">
        Loading quiz...
      </div>
    );
  }

  if (!sessionData) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Quiz session not found
      </div>
    );
  }

  const totalPossiblePoints = sessionData.quiz.questions.reduce((sum, question) => sum + (question.points ?? 1), 0);

  // WAITING state
  if (status === "waiting") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface px-4 py-8">
        <div className="w-full max-w-md overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
          <div className="border-b border-border px-6 py-6 text-center">
            <p className="inline-flex items-center gap-2 text-sm font-medium text-muted">
              <span className="h-2 w-2 rounded-full bg-success pulse-dot" />
              Waiting for your teacher to start
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground">{sessionData.quiz.title}</h1>
          </div>
          <dl className="grid grid-cols-3 divide-x divide-border text-center">
            <div className="px-2 py-4">
              <dt className="text-xs text-muted">Code</dt>
              <dd className="mt-1 font-mono text-base font-semibold tracking-wider text-foreground">{sessionData.code}</dd>
            </div>
            <div className="px-2 py-4">
              <dt className="text-xs text-muted">Questions</dt>
              <dd className="mt-1 text-base font-semibold tabular-nums text-foreground">{sessionData.quiz.activeQuestionCount}</dd>
            </div>
            <div className="px-2 py-4">
              <dt className="text-xs text-muted">{sessionData.quiz.timerType === "PER_QUESTION" ? "Per question" : "Time limit"}</dt>
              <dd className="mt-1 text-base font-semibold tabular-nums text-foreground">
                {sessionData.quiz.timerType === "PER_QUESTION"
                  ? `${sessionData.quiz.duration}s`
                  : `${Math.max(1, Math.floor(sessionData.quiz.duration / 60))} min`}
              </dd>
            </div>
          </dl>
          <p className="border-t border-border bg-surface px-6 py-4 text-center text-sm text-muted">
            Keep this screen open. The quiz starts automatically
            {sessionData.quiz.antiCheatEnabled ? " in secure fullscreen mode" : ""}.
          </p>
        </div>
      </div>
    );
  }

  // FINISHED state
  if (status === "finished") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface px-4 py-8">
        <div className="w-full max-w-md rounded-2xl border border-border bg-white p-6 text-center shadow-sm sm:p-8">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-success/10 text-success">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {alreadyCompleted ? "You already completed this quiz" : "Quiz submitted"}
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            {alreadyCompleted
              ? "This attempt was already saved. Your score is below."
              : sessionData.quiz.title}
          </p>
          {score !== null && (
            <div className="my-6 rounded-xl border border-border bg-surface py-6">
              <div className="text-4xl font-bold tabular-nums text-foreground">
                {score}<span className="text-muted">/{totalPossiblePoints}</span>
              </div>
              <div className="mt-1 text-sm text-muted">
                {totalPossiblePoints > 0
                  ? Math.round((score / totalPossiblePoints) * 100)
                  : 0}% correct
              </div>
            </div>
          )}
          {sessionData.quiz.antiCheatEnabled && warningCount > 0 && (
            <p className="mb-5 rounded-lg border border-danger/25 bg-danger/5 px-4 py-3 text-left text-sm text-danger">
              {warningCount} secure-mode violation{warningCount > 1 ? "s were" : " was"} reported to your teacher.
            </p>
          )}
          <a
            href="/student"
            className="inline-flex w-full items-center justify-center rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark"
          >
            Back to dashboard
          </a>
        </div>
      </div>
    );
  }

  // ACTIVE state — Quiz in progress
  const currentQuestion = questions[currentIndex];
  if (questions.length === 0 || !currentQuestion) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted text-sm">Loading questions...</p>
      </div>
    );
  }

  const allowSkip = sessionData.quiz.allowSkip !== false;
  const currentAnswer = answers[currentQuestion.id] || "";
  const answeredCount = questions.filter((question) => {
    const value = answers[question.id];
    return typeof value === "string" && value.trim().length > 0;
  }).length;
  const answerProgress = sessionData.quiz.activeQuestionCount > 0 ? (answeredCount / sessionData.quiz.activeQuestionCount) * 100 : 0;
  const canGoNext = currentIndex < questions.length - 1;
  // Prev is allowed only if not on first question, skip is enabled, and the previous question's timer hasn't expired
  const prevQuestion = questions[currentIndex - 1];
  const canGoPrev = currentIndex > 0 && allowSkip && !lockedQuestionIds.has(prevQuestion?.id ?? "");
  const questionTypeLabel = QUESTION_TYPE_LABELS[currentQuestion.type] || currentQuestion.type;
  const displayTimeLeft = sessionData.quiz.timerType === "PER_QUESTION" ? perQuestionTimeLeft : timeLeft;
  const isTimeLow = sessionData.quiz.timerType === "PER_QUESTION" ? perQuestionTimeLeft < 10 : timeLeft < 60;
  const secureModeRequired = Boolean(sessionData.quiz.antiCheatEnabled);
  // iOS non-standalone users get a dedicated "Add to Home Screen" guide overlay.
  const iosGuideRequired = isIOS && !isStandalone && secureModeRequired;
  const secureModeBlocked = !iosGuideRequired && secureModeRequired && (!isFullscreenActive || focusLost);
  const secureModeTitle = focusLost || warningCount > 0 ? "Premium Mode Interrupted" : "Enter Premium Mode";
  const secureModeMessage = focusLost || warningCount > 0
    ? "The quiz was covered because fullscreen or focus was lost. Your teacher has been notified. Return to Premium Mode to continue."
    : "This quiz is protected. Question content stays hidden until fullscreen is active on this device.";

  return (
    <div
      className="min-h-screen bg-surface select-none"
      onCopy={(e) => e.preventDefault()}
      onPaste={(e) => e.preventDefault()}
      onCut={(e) => e.preventDefault()}
    >
      {/* ── iOS PWA Guide Overlay ── */}
      {iosGuideRequired && (
        <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-slate-950/97 backdrop-blur-sm px-6 text-center">
          <div className="w-full max-w-sm">
            <div className="w-16 h-16 rounded-2xl bg-blue-500/20 text-blue-400 flex items-center justify-center mx-auto mb-5">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="5" y="2" width="14" height="20" rx="2" ry="2"/>
                <line x1="12" y1="18" x2="12.01" y2="18"/>
              </svg>
            </div>
            <h2 className="text-2xl font-black text-white mb-2">Open in Fullscreen Mode</h2>
            <p className="text-slate-400 text-sm mb-6 max-w-xs mx-auto leading-6">
              iPhone&apos;s Safari doesn&apos;t support fullscreen. Add QuizPH to your Home Screen — it opens without the browser bar, enabling Premium Mode automatically.
            </p>
            <div className="bg-white/8 rounded-xl border border-white/10 p-5 text-left space-y-4 mb-6">
              <div className="flex items-start gap-3">
                <span className="w-7 h-7 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-black flex-shrink-0 mt-0.5">1</span>
                <div>
                  <p className="text-white text-sm font-semibold">Tap the Share button in Safari</p>
                  <p className="text-slate-400 text-xs mt-0.5">The <span className="font-bold text-slate-300">↑</span> icon in the toolbar at the bottom of your screen</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="w-7 h-7 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-black flex-shrink-0 mt-0.5">2</span>
                <div>
                  <p className="text-white text-sm font-semibold">Tap &ldquo;Add to Home Screen&rdquo;</p>
                  <p className="text-slate-400 text-xs mt-0.5">Scroll down the share sheet to find this option, then tap <span className="font-bold text-slate-300">Add</span></p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="w-7 h-7 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-black flex-shrink-0 mt-0.5">3</span>
                <div>
                  <p className="text-white text-sm font-semibold">Open QuizPH from your Home Screen</p>
                  <p className="text-slate-400 text-xs mt-0.5">Navigate back to this quiz link — Premium Mode will open in fullscreen automatically</p>
                </div>
              </div>
            </div>
            <button
              onClick={() => window.location.reload()}
              className="w-full px-6 py-3.5 rounded-2xl bg-primary text-white font-black text-sm shadow-lg hover:bg-primary/90 transition"
            >
              I&apos;ve added it — Check Again
            </button>
            <p className="text-slate-500 text-xs mt-3">
              Already opened from Home Screen? Tap above to verify.
            </p>
          </div>
        </div>
      )}

      {/* ── Secure-mode / Focus-loss overlay ── */}
      {secureModeBlocked && (
        <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-slate-950/97 backdrop-blur-sm px-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-danger/15 text-danger flex items-center justify-center mx-auto mb-5">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
              <line x1="12" y1="9" x2="12" y2="13"/>
              <line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
          </div>
          <h2 className="text-2xl font-black text-white mb-2">{secureModeTitle}</h2>
          <p className="text-slate-400 text-sm mb-2 max-w-sm leading-6">
            {secureModeMessage}
          </p>
          {warningCount > 0 && (
            <p className="text-danger text-sm font-bold mb-3 px-4 py-2 rounded-xl bg-danger/15 border border-danger/30">
              {warningCount} violation{warningCount > 1 ? "s" : ""} recorded — your teacher can see this
            </p>
          )}
          {secureModeError && (
            <p className="mb-4 max-w-sm rounded-2xl border border-danger/25 bg-danger/10 px-4 py-3 text-xs font-medium text-danger">
              {secureModeError}
            </p>
          )}
          <button
            onClick={handleReenterFullscreen}
            className="px-8 py-3.5 rounded-2xl bg-primary text-white font-black text-sm shadow-lg hover:bg-primary/90 transition"
          >
            {isFullscreenActive ? "Return to Quiz" : "Enter Premium Mode"}
          </button>
        </div>
      )}

      {/* Warning Modal */}
      {sessionData.quiz.antiCheatEnabled && warningVisible && !secureModeBlocked && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/72 px-4 backdrop-blur-sm">
          <div className="mx-4 max-w-md rounded-xl bg-white p-7 text-center shadow-2xl">
            <div className="w-14 h-14 rounded-full bg-danger/10 text-danger flex items-center justify-center mx-auto mb-4">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
              </svg>
            </div>
            <h2 className="text-xl font-bold text-danger mb-2">
              {warningCount <= 1 ? "You left the quiz window" : "Multiple violations recorded"}
            </h2>
            <p className="text-muted mb-4">
              {warningCount <= 1
                ? "You left fullscreen mode or switched tabs. If this was accidental, please return to continue."
                : "You have multiple violations. Each one is being recorded and reported to your teacher."}
            </p>
            <p className="text-sm text-danger font-medium mb-6">
              Warnings: {warningCount}
            </p>
            <button
              onClick={handleReenterFullscreen}
              className="px-6 py-3 bg-primary text-white font-semibold rounded-2xl hover:bg-primary-dark transition"
            >
              Return to Fullscreen & Continue
            </button>
          </div>
        </div>
      )}
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-3 pb-28 pt-3 sm:px-5 sm:pb-8 sm:pt-5 lg:px-8">
        <header className="sticky top-2 z-20 overflow-hidden rounded-xl border border-border bg-white shadow-sm">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-sm font-semibold text-foreground sm:text-base">{sessionData.quiz.title}</h1>
              <p className="mt-0.5 text-xs tabular-nums text-muted">
                Question {currentIndex + 1} of {sessionData.quiz.activeQuestionCount} · {answeredCount} answered
              </p>
            </div>

            <div className="flex flex-shrink-0 items-center gap-2">
              {sessionData.quiz.antiCheatEnabled && warningCount > 0 && (
                <span className="rounded-lg bg-danger/10 px-2.5 py-2 text-xs font-semibold tabular-nums text-danger">
                  {warningCount} violation{warningCount > 1 ? "s" : ""}
                </span>
              )}
              <div
                role="timer"
                aria-label="Time remaining"
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold tabular-nums ${isTimeLow ? "bg-danger/10 text-danger" : "bg-primary/10 text-primary"}`}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                </svg>
                {formatTime(displayTimeLeft)}
              </div>
            </div>
          </div>
          <div className="h-1 bg-slate-100">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${answerProgress}%` }}
            />
          </div>
        </header>

        {/* 1-minute time warning banner */}
        {showTimeWarning && (
          <div role="alert" className="mt-3 flex items-center gap-3 rounded-lg border border-danger/25 bg-danger/10 px-4 py-3 text-sm font-medium text-danger">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
            </svg>
            <span>Less than 1 minute remaining — finish up and submit!</span>
            <button onClick={() => setShowTimeWarning(false)} className="ml-auto opacity-60 hover:opacity-100" aria-label="Dismiss">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
        )}

        <main className={`mt-4 grid flex-1 gap-4 ${allowSkip ? "lg:grid-cols-[minmax(0,1fr)_260px]" : ""} lg:items-start`}>
          {answerSaveError && (
            <div className="rounded-lg border border-danger/20 bg-danger/5 px-4 py-3 text-sm font-medium text-danger lg:col-span-full">
              {answerSaveError} Your latest answers remain queued for retry.
            </div>
          )}
          <section className="rounded-xl border border-border bg-white p-4 shadow-sm sm:p-6">
            <p className="text-xs font-medium text-muted">{questionTypeLabel}</p>

            <h2 className="mt-2 text-xl font-semibold leading-snug text-foreground sm:text-2xl">
              {currentQuestion.text}
            </h2>

            {currentQuestion.type === "SHORT_ANSWER" ? (
              <div className="mt-6">
                <label className="mb-2 block text-sm font-medium text-foreground">Your answer</label>
                <textarea
                  value={currentAnswer}
                  onChange={(e) => handleAnswer(currentQuestion.id, e.target.value)}
                  onKeyDown={async (e) => {
                    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                      e.preventDefault();
                      await persistCurrentAnswer(currentQuestion);
                      if (canGoNext) {
                        const newIdx = currentIndex + 1;
                        navigateToQuestion(newIdx);
                        persistQuestionIndex(newIdx);
                      } else {
                        handleSubmitQuiz();
                      }
                    }
                  }}
                  className="min-h-36 w-full rounded-lg border border-border bg-white px-4 py-3 text-base text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  placeholder="Type your answer here… (Ctrl+Enter to continue)"
                  autoComplete="off"
                />
              </div>
            ) : currentQuestion.type === "MATH" ? (
              <div className="mt-6">
                <label className="mb-2 block text-sm font-medium text-foreground">Your answer</label>
                <div className="flex items-center gap-3">
                  <span className="text-xl font-semibold text-muted" aria-hidden="true">=</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={currentAnswer}
                    onChange={(e) => handleAnswer(currentQuestion.id, e.target.value)}
                    onKeyDown={async (e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        await persistCurrentAnswer(currentQuestion);
                        if (canGoNext) {
                          const newIdx = currentIndex + 1;
                          navigateToQuestion(newIdx);
                          persistQuestionIndex(newIdx);
                        } else {
                          handleSubmitQuiz();
                        }
                      }
                    }}
                    className="min-w-0 flex-1 rounded-lg border border-border bg-white px-4 py-3 font-mono text-lg text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    placeholder="Type your answer…"
                    autoComplete="off"
                  />
                </div>
                <p className="mt-2 text-xs text-muted">Enter a number or expression (e.g. 42, 3.14, −2). Press Enter to continue.</p>
              </div>
            ) : (
              <div className="mt-6 grid gap-2.5">
                {currentQuestion.options.map((opt, optionIndex) => {
                  const isSelected = currentAnswer === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleAnswer(currentQuestion.id, opt.id)}
                      className={`flex w-full items-center gap-3 rounded-lg border px-4 py-3.5 text-left transition ${
                        isSelected
                          ? "border-primary bg-primary/10 ring-1 ring-primary"
                          : "border-border bg-white hover:border-primary/40 hover:bg-surface"
                      }`}
                    >
                      <span className={`inline-flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md text-sm font-semibold ${isSelected ? "bg-primary text-white" : "bg-slate-100 text-slate-700"}`}>
                        {String.fromCharCode(65 + optionIndex)}
                      </span>
                      <span className="min-w-0 text-base leading-6 text-foreground">{opt.text}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {allowSkip && <aside className="lg:sticky lg:top-24">
            <div className="rounded-xl border border-border bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">Questions</h3>
                <span className="text-xs tabular-nums text-muted">
                  {answeredCount}/{sessionData.quiz.activeQuestionCount} answered
                </span>
              </div>
              <div className="mt-3 grid grid-cols-6 gap-1.5 sm:grid-cols-10 lg:grid-cols-5">
                {questions.map((question, idx) => {
                  const isCurrent = idx === currentIndex;
                  const hasAnswer = Boolean(answers[question.id]?.trim());
                  const isLocked = lockedQuestionIds.has(question.id);
                  return (
                    <button
                      key={question.id}
                      onClick={async () => {
                        if (isLocked) return;
                        await persistCurrentAnswer(currentQuestion);
                        navigateToQuestion(idx);
                        persistQuestionIndex(idx);
                      }}
                      disabled={isLocked}
                      aria-current={isCurrent ? "step" : undefined}
                      title={isLocked ? "Time expired — this question is locked" : undefined}
                      className={`h-10 rounded-md border text-sm font-medium tabular-nums transition ${
                        isCurrent
                          ? "border-primary bg-primary text-white"
                          : isLocked
                          ? "cursor-not-allowed border-border bg-slate-100 text-muted line-through opacity-60"
                          : hasAnswer
                          ? "border-primary/30 bg-primary/10 text-primary"
                          : "border-border bg-white text-muted hover:border-primary/40"
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>}
        </main>

        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-white px-3 py-3 sm:static sm:mt-4 sm:rounded-xl sm:border sm:p-3 sm:shadow-sm">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <button
              onClick={async () => {
                await persistCurrentAnswer(currentQuestion);
                const newIdx = Math.max(0, currentIndex - 1);
                navigateToQuestion(newIdx);
                persistQuestionIndex(newIdx);
              }}
              disabled={!canGoPrev}
              className="inline-flex min-w-[96px] items-center justify-center gap-1.5 rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-semibold text-foreground transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 18 9 12 15 6"/>
              </svg>
              Prev
            </button>

            <p className="min-w-0 flex-1 text-center text-xs text-muted sm:text-sm">
              {currentAnswer.trim() ? "Answer selected" : "Not answered yet"}
            </p>

            {canGoNext ? (
              <button
                onClick={async () => {
                  await persistCurrentAnswer(currentQuestion);
                  const newIdx = currentIndex + 1;
                  navigateToQuestion(newIdx);
                  persistQuestionIndex(newIdx);
                }}
                disabled={!allowSkip && !currentAnswer.trim()}
                className="inline-flex min-w-[96px] items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 18 15 12 9 6"/>
                </svg>
              </button>
            ) : (
              <button
                onClick={async () => {
                  await persistCurrentAnswer(currentQuestion);
                  handleSubmitQuiz();
                }}
                className="inline-flex min-w-[96px] items-center justify-center gap-1.5 rounded-lg bg-success px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
              >
                Submit
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function StudentQuizPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-muted">Loading...</div>}>
      <StudentQuizContent />
    </Suspense>
  );
}
