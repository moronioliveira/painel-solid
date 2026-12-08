import { and, eq } from "drizzle-orm";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/db";
import { users, workspaces } from "@/db/schema";
import { sessionSecret } from "./secret";
import { sessionRevoked } from "./recovery";

const COOKIE = "ps_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 dias

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  workspaceId: string;
  workspaceName: string;
  timezone: string;
  /** Já confirmou o e-mail pelo link. */
  emailVerified: boolean;
};

export async function createSession(userId: string): Promise<void> {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(sessionSecret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

/** Usuário logado, ou null. Confere no banco a cada requisição (uma vez por render). */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  let userId: string | undefined;
  let issuedAt: number | undefined;
  try {
    const { payload } = await jwtVerify(token, sessionSecret(), { algorithms: ["HS256"] });
    userId = payload.sub;
    issuedAt = payload.iat;
  } catch {
    return null;
  }
  if (!userId) return null;
  const db = await getDb();
  const [row] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      workspaceId: users.workspaceId,
      workspaceName: workspaces.name,
      timezone: workspaces.timezone,
      emailVerifiedAt: users.emailVerifiedAt,
      passwordChangedAt: users.passwordChangedAt,
    })
    .from(users)
    .innerJoin(workspaces, eq(workspaces.id, users.workspaceId))
    .where(and(eq(users.id, userId)));
  if (!row) return null;
  // Senha trocada depois que esta sessão foi aberta (por exemplo, em outro aparelho): sai.
  if (sessionRevoked(issuedAt, row.passwordChangedAt)) return null;
  const { emailVerifiedAt, passwordChangedAt: _changed, ...user } = row;
  void _changed;
  return { ...user, emailVerified: emailVerifiedAt !== null };
});

/** Toda página e ação do painel começa por aqui. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}
