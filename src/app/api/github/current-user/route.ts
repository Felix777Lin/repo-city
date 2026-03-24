import { NextResponse } from "next/server";

export async function GET(_request: Request) {
  const token = process.env.GITHUB_TOKEN;
  
  if (!token) {
    return NextResponse.json(
      { error: "未配置 GITHUB_TOKEN" },
      { status: 401 }
    );
  }

  // 获取当前 Token 对应的用户信息
  const res = await fetch("https://api.github.com/user", {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    return NextResponse.json(
      { error: "无法获取用户信息" },
      { status: res.status }
    );
  }

  const data = await res.json();
  return NextResponse.json({ login: data.login });
}
