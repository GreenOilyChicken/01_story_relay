import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";
import { verifyEmailCode } from "@/lib/email-code";
import { findOrCreateUser } from "@/lib/users";

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: process.env.AUTH_SECRET,
  trustHost: true,
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    GitHub({
      clientId: process.env.GITHUB_ID ?? "",
      clientSecret: process.env.GITHUB_SECRET ?? "",
    }),
    Credentials({
      name: "邮箱验证码",
      credentials: {
        email: { label: "邮箱", type: "email" },
        code: { label: "验证码", type: "text" },
      },
      async authorize(credentials) {
        const email = String(credentials?.email ?? "").trim().toLowerCase();
        const code = String(credentials?.code ?? "").trim();
        if (!email || !code) return null;
        if (!(await verifyEmailCode(email, code))) return null;

        const user = await findOrCreateUser("email", email, { email });
        return {
          id: String(user.id),
          email: user.email ?? email,
          name: email,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, account, profile }) {
      if (account?.provider === "github" && profile) {
        const github = profile as {
          login?: string;
          name?: string | null;
          email?: string | null;
          avatar_url?: string | null;
        };
        const login = github.login ?? github.email ?? github.name;
        if (login) {
          const user = await findOrCreateUser("github", login, {
            email: github.email ?? null,
            avatarUrl: github.avatar_url ?? null,
          });
          token.sub = String(user.id);
          token.login = login;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
      }
      return session;
    },
  },
});
