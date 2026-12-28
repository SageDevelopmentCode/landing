"use client";

import { useCallback, useState } from "react";
import { MotionConfig } from "framer-motion";
import type { TimeclockTeacher } from "@/app/actions/timeclock";
import ClockView from "./_parts/ClockView";
import PinEntry from "./_parts/PinEntry";

export default function TimeclockClient() {
  // The code is kept in memory only: it is the credential every kiosk action checks.
  const [session, setSession] = useState<{ teacher: TimeclockTeacher; code: string } | null>(null);
  const exit = useCallback(() => setSession(null), []);

  return (
    <MotionConfig reducedMotion="user">
      <main>
        {session ? (
          <ClockView teacher={session.teacher} code={session.code} onExit={exit} />
        ) : (
          <PinEntry onSuccess={(teacher, code) => setSession({ teacher, code })} />
        )}
      </main>
    </MotionConfig>
  );
}
