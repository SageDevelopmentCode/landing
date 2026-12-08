// Garden feedback for Tuition: toasts, haptics and confetti that react to
// useParentTuition's results. Stripe itself stays inside the billing sheets.
import type { ConfettiHandle } from "@/components/garden";
import { haptic, READ_ONLY_TOAST, useToast } from "@/components/garden";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ParentTuition } from "../useParentTuition";

export function useTuitionFeedback(c: ParentTuition) {
  const toast = useToast();
  const confettiRef = useRef<ConfettiHandle>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const refreshRef = useRef<(() => Promise<void>) | null>(null);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    const r = await c.reload();
    setRefreshing(false);
    if (r.ok) {
      toast.show({ tone: "success", title: "You're up to date", duration: 1600, silent: true });
      haptic.tap();
    } else {
      toast.show({
        tone: "error",
        title: "Couldn't refresh",
        message: "Check your connection and try again.",
        action: { label: "Retry", onPress: () => void refreshRef.current?.() },
      });
    }
  }, [c, toast]);

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  // ── Deep link: ?friday=YYYY-MM-DD ("Register now!" on a Field Friday event) ──
  const router = useRouter();
  const { friday } = useLocalSearchParams<{ friday?: string }>();
  const handledFridayRef = useRef<string | null>(null);
  useEffect(() => {
    if (!friday) {
      handledFridayRef.current = null;
      return;
    }
    // Wait for the family's data; the param stays until then.
    if (c.loading || c.applications.length === 0 || handledFridayRef.current === friday) return;
    handledFridayRef.current = friday;
    router.setParams({ friday: undefined });
    const result = c.openFridayRegistration(friday);
    if (result) {
      toast.show({ tone: "success", title: "Already registered", message: result.alreadyRegistered });
    }
  }, [friday, c, router, toast]);

  const retryLoad = useCallback(async () => {
    setRetrying(true);
    const r = await c.retryLoad();
    setRetrying(false);
    if (r.ok) haptic.success();
  }, [c]);

  /** Fix: preview used to block payments silently — now it says why. */
  const guardPayment = useCallback(
    (fn: () => void) => () => {
      if (c.isReadOnlyPreview) {
        toast.show(READ_ONLY_TOAST);
        return;
      }
      fn();
    },
    [c.isReadOnlyPreview, toast],
  );

  const selectChild = useCallback(
    (id: string) => {
      if (id === c.activeChildId) return;
      haptic.select();
      c.setActiveChildId(id);
    },
    [c],
  );

  /** "Who's coming?" in the Friday sheet. */
  const selectFridayChild = useCallback(
    (id: string) => {
      if (id === c.selectionStudentId) return;
      haptic.select();
      c.selectFridayChild(id);
    },
    [c],
  );

  /** Every billing sheet calls this after Stripe reports success. */
  const onPaymentSuccess = useCallback(async () => {
    haptic.success();
    confettiRef.current?.fire();
    toast.show({
      tone: "success",
      title: "Payment received 🎉",
      message: "It'll show up in your payment history.",
    });
    await c.reload();
  }, [c, toast]);

  return {
    toast,
    confettiRef,
    refreshing,
    retrying,
    refresh,
    retryLoad,
    guardPayment,
    selectChild,
    selectFridayChild,
    onPaymentSuccess,
  };
}

export type TuitionFeedback = ReturnType<typeof useTuitionFeedback>;
