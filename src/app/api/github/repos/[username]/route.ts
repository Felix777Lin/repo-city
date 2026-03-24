import { NextResponse } from "next/server";

type CacheEntry<T> = {
  expiresAt: number;
  value: T;
};

const reposCache = new Map<string, CacheEntry<unknown>>();
const TTL_MS = 5 * 60_000; // 5分钟缓存

// 获取当前 Token 对应的用户名
async function getCurrentUser(token: string): Promise<string | null> {
  try {
    const res = await fetch("https://api.github.com/user", {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.login;
  } catch {
    return null;
  }
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ username: string }> }
) {
  const { username } = await context.params;
  const token = process.env.GITHUB_TOKEN;
  
  if (!token) {
    return NextResponse.json(
      { error: "未配置 GITHUB_TOKEN" },
      { status: 401 }
    );
  }

  // 获取当前 Token 对应的用户名
  const currentUser = await getCurrentUser(token);
  if (!currentUser) {
    return NextResponse.json(
      { error: "无法获取当前用户信息，请检查 GITHUB_TOKEN 是否有效" },
      { status: 401 }
    );
  }

  // 只允许访问当前用户的数据
  if (username !== currentUser) {
    return NextResponse.json(
      { error: "只能访问自己的仓库" },
      { status: 403 }
    );
  }

  // 检查缓存
  const cached = reposCache.get(username);
  const now = Date.now();
  if (cached && cached.expiresAt > now) {
    return NextResponse.json(cached.value);
  }

  // 获取当前用户的仓库列表
  const res = await fetch(
    `https://api.github.com/users/${username}/repos?per_page=20&sort=updated`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
      },
      next: { revalidate: 60 },
    }
  );

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    return NextResponse.json(
      { error: "GitHub request failed", status: res.status, body: text },
      { status: res.status }
    );
  }

  const data = await res.json();
  reposCache.set(username, { expiresAt: now + TTL_MS, value: data });
  return NextResponse.json(data);
}
