"use client";;
import { useCallback, useEffect, useRef, useState } from "react";
import { resolveRestingChartPhase } from "./chart-phase";

export function useChartPhaseOrchestrator({
  chartStatus,
  targetData,
  skeletonData,
  animationDuration,
  yDomainTweenDuration,
  revealSignature = "",
  skipEnterReveal = false
}) {
  const [chartPhase, setChartPhase] = useState(() =>
    resolveRestingChartPhase(chartStatus));
  const [plotData, setPlotData] = useState(() =>
    chartStatus === "loading" ? skeletonData : targetData);
  const [revealEpoch, setRevealEpoch] = useState(0);
  const [concealEpoch, setConcealEpoch] = useState(0);
  const [isLoaded, setIsLoaded] = useState(() => chartStatus === "ready");
  const prevStatusRef = useRef(chartStatus);

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: status transition branches for animation durations
  useEffect(() => {
    const prevStatus = prevStatusRef.current;
    if (prevStatus === chartStatus) {
      return;
    }
    prevStatusRef.current = chartStatus;

    // Settle the transition one microtask later: the effect body then only
    // reads state instead of synchronously scheduling more renders.
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) {
        return;
      }
      if (chartStatus === "ready" && prevStatus === "loading") {
        setIsLoaded(false);
        if (animationDuration <= 0) {
          if (yDomainTweenDuration <= 0) {
            setPlotData(targetData);
            setChartPhase("revealing");
          } else {
            setChartPhase("gridTweenReady");
          }
        } else {
          setChartPhase("exiting");
        }
        return;
      }

      if (chartStatus === "loading" && prevStatus === "ready") {
        setIsLoaded(false);
        if (animationDuration <= 0) {
          if (yDomainTweenDuration <= 0) {
            setPlotData(skeletonData);
            setChartPhase("loading");
          } else {
            setChartPhase("gridTweenLoading");
          }
        } else {
          setConcealEpoch((epoch) => epoch + 1);
          setChartPhase("exitingReady");
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    animationDuration,
    chartStatus,
    skeletonData,
    targetData,
    yDomainTweenDuration,
  ]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: revealSignature replays enter
  useEffect(() => {
    if (skipEnterReveal) {
      return;
    }
    if (chartStatus !== "ready") {
      return;
    }
    if (chartPhase !== "ready") {
      return;
    }

    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) {
        return;
      }
      setChartPhase("revealing");
      setIsLoaded(false);
    });
    return () => {
      cancelled = true;
    };
  }, [animationDuration, chartPhase, chartStatus, revealSignature, skipEnterReveal]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) {
        return;
      }
      switch (chartPhase) {
        case "loading":
          if (chartStatus === "loading") {
            setPlotData(skeletonData);
          }
          break;
        case "exiting":
          setPlotData(skeletonData);
          break;
        case "exitingReady":
        case "gridTweenLoading":
        case "gridTweenReady":
        case "revealing":
        case "ready":
          setPlotData(targetData);
          break;
        default:
          break;
      }
    });
    return () => {
      cancelled = true;
    };
  }, [chartPhase, chartStatus, skeletonData, targetData]);

  /** Loading pulse exit finished — tween grid to ready spacing next. */
  const notifyLoadingPulseComplete = useCallback(() => {
    setChartPhase((phase) => (phase === "exiting" ? "gridTweenReady" : phase));
  }, []);

  /** Ready series conceal finished — tween grid to loading spacing next. */
  const notifyRevealConcealComplete = useCallback(() => {
    setChartPhase((phase) => (phase === "exitingReady" ? "gridTweenLoading" : phase));
  }, []);

  /** Grid tween finished — enter the next resting phase. */
  const notifyYDomainTweenComplete = useCallback(() => {
    setChartPhase((phase) => {
      if (phase === "gridTweenLoading") return "loading";
      if (phase === "gridTweenReady") return "revealing";
      return phase;
    });
  }, []);

  useEffect(() => {
    if (chartPhase !== "revealing") {
      return;
    }

    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) {
        return;
      }
      setRevealEpoch((epoch) => epoch + 1);
      if (animationDuration <= 0) {
        setChartPhase("ready");
        setIsLoaded(true);
      }
    });

    if (animationDuration <= 0) {
      return () => {
        cancelled = true;
      };
    }

    const timer = window.setTimeout(() => {
      setChartPhase("ready");
      setIsLoaded(true);
    }, animationDuration);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [animationDuration, chartPhase]);

  return {
    chartPhase,
    plotData,
    revealEpoch,
    concealEpoch,
    isLoaded,
    notifyLoadingPulseComplete,
    notifyRevealConcealComplete,
    notifyYDomainTweenComplete,
  };
}
