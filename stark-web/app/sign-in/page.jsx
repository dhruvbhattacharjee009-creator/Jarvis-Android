import { redirect } from "next/navigation";

// The personal JARVIS workspace no longer uses account creation or sign-in.
export default function SignInPage() {
  redirect("/");
}
