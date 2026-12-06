"use client";

import { useActionState } from "react";
import { Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn, type LoginState } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, {});
  return (
    <Card className="mx-auto w-full max-w-sm bg-card/85">
      <CardHeader>
        <span className="mb-2 grid size-11 place-items-center rounded-full bg-muted text-primary">
          <Lock className="size-5" />
        </span>
        <CardTitle className="text-xl">Staff sign-in</CardTitle>
        <CardDescription>See enrolments and spots left in every group.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={action} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="passcode">Club passcode</Label>
            <Input id="passcode" name="passcode" type="password" autoComplete="current-password" required className="h-12 text-base" aria-invalid={!!state.error} />
            {state.error && <p className="text-[13px] font-medium text-destructive">{state.error}</p>}
          </div>
          <Button type="submit" disabled={pending} className="h-12 text-base font-semibold">
            {pending && <Loader2 className="animate-spin" />}
            Sign in
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
