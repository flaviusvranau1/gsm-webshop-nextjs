import { redirect } from "next/navigation";
import { getSession, type Session } from "@/lib/auth/session";
import { db } from "@/lib/db";

/**
 * Admin guards. Staff can operate the shop; only the owner sees settings
 * and the audit log. Every admin page calls one of these first.
 */
export async function requireStaff(): Promise<Session> {
  const session = await getSession();
  if (!session || (session.role !== "STAFF" && session.role !== "OWNER")) {
    redirect("/admin/login");
  }
  return session;
}

export async function requireOwner(): Promise<Session> {
  const session = await requireStaff();
  if (session.role !== "OWNER") redirect("/admin");
  return session;
}

export async function audit(
  session: Session,
  action: string,
  subject = "",
  detail = "",
): Promise<void> {
  const user = await db.user.findUnique({ where: { id: session.uid } });
  await db.auditLog.create({
    data: {
      byUserId: session.uid,
      byEmail: user?.email ?? "?",
      action,
      subject,
      detail,
    },
  });
}
