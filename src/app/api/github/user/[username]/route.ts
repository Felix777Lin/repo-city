import { NextResponse } from "next/server";

type CacheEntry<T> = {
  expiresAt: number;
  value: T;
};

const userCache = new Map<string, CacheEntry<unknown>>();
const TTL_MS = 5 * 60_000; // 5分钟缓存

// 获取当前 Token 对应的用户信息
async function getCurrentUserInfo(token: string): Promise<any | null> {
  try {
    const res = await fetch("https://api.github.com/user", {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) return null;
    return await res.json();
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

  // 获取当前 Token 对应的用户信息
  const currentUser = await getCurrentUserInfo(token);
  if (!currentUser) {
    return NextResponse.json(
      { error: "无法获取当前用户信息，请检查 GITHUB_TOKEN 是否有效" },
      { status: 401 }
    );
  }

  // 只允许访问当前用户的数据
  if (username !== currentUser.login) {
    return NextResponse.json(
      { error: "只能访问自己的数据" },
      { status: 403 }
    );
  }

  // 检查缓存
  const cached = userCache.get(username);
  const now = Date.now();
  if (cached && cached.expiresAt > now) {
    return NextResponse.json(cached.value);
  }

  // 获取当前用户的仓库列表
  const reposRes = await fetch(
    `https://api.github.com/users/${username}/repos?per_page=100&sort=updated`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
      },
      next: { revalidate: 60 },
    }
  );

  // 计算总 stars
  let totalStars = 0;
  if (reposRes.ok) {
    const repos = await reposRes.json();
    totalStars = repos.reduce((sum: number, repo: any) => sum + (repo.stargazers_count || 0), 0);
  }

  // contributions 近似值
  const contributions = (currentUser.public_repos || 0) * 50 + (currentUser.followers || 0) * 2;

  // 扩展数据
  const enhancedData = {
    ...currentUser,
    total_stars: totalStars,
    contributions,
  };

  userCache.set(username, { expiresAt: now + TTL_MS, value: enhancedData });
  return NextResponse.json(enhancedData);
}
