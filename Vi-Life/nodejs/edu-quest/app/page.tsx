"use client";

import { useEffect, useState } from "react";
import { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

type Task = {
  id: number;
  title: string;
  points: number;
  done: boolean;
  user_id?: string;
};

function getCharacterStage(points: number) {
  if (points >= 70) {
    return { level: 3, name: "覚醒ドラゴン", emoji: "🐉", message: "すごい！今日も完璧だ！" };
  }
  if (points >= 30) {
    return { level: 2, name: "元気な子リュウ", emoji: "🦖", message: "いい調子！もうすぐ進化するよ！" };
  }
  return { level: 1, name: "ふしぎなタマゴ", emoji: "🥚", message: "クエストを達成して育てよう！" };
}

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // ログインフォーム用の状態
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [authMessage, setAuthMessage] = useState("");

  // クエスト用の状態
  const [tasks, setTasks] = useState<Task[]>([]);
  const [tasksLoading, setTasksLoading] = useState(false);

  // 1. 現在のログイン状態をチェック＆変化を監視
  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user);
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // 2. ログインできたら「その人のクエスト」を取得する
  useEffect(() => {
    if (!user) {
      setTasks([]);
      return;
    }

    const fetchMyTasks = async () => {
      setTasksLoading(true);
      const { data, error } = await supabase
        .from("tasks")
        .select("*")
        .order("id", { ascending: true });

      if (error) {
        console.error("データ取得エラー:", error.message);
      } else if (data && data.length === 0) {
        // 新規ユーザー初回ログイン時：自動で初期クエスト4つを作成する
        const starterTasks = [
          { title: "漢字ドリルを1ページやる", points: 20, done: false, user_id: user.id },
          { title: "計算プリントを終わらせる", points: 30, done: false, user_id: user.id },
          { title: "英語の音読を10分する", points: 25, done: false, user_id: user.id },
          { title: "明日の準備を自分で終わらせる", points: 15, done: false, user_id: user.id },
        ];
        const { data: inserted, error: insertError } = await supabase
          .from("tasks")
          .insert(starterTasks)
          .select();

        if (!insertError && inserted) {
          setTasks(inserted);
        }
      } else if (data) {
        setTasks(data);
      }
      setTasksLoading(false);
    };

    fetchMyTasks();
  }, [user]);

  // ログイン／新規登録の実行
  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMessage("");

    if (isSignUp) {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) {
        setAuthMessage(`登録エラー: ${error.message}`);
      } else {
        setAuthMessage("登録完了！ログインしました。");
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setAuthMessage(`ログインエラー: ${error.message}`);
      }
    }
  };

  // ログアウト
  const handleLogout = async () => {
    await supabase.auth.signOut();
    setPassword(""); // ← この1行を追加（パスワードを消す）
    setAuthMessage("");
  };

  // タスク達成の切り替え
  const handleToggleTask = async (task: Task) => {
    const nextDone = !task.done;
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, done: nextDone } : t))
    );
    const { error } = await supabase
      .from("tasks")
      .update({ done: nextDone })
      .eq("id", task.id);

    if (error) console.error("更新エラー:", error.message);
  };

  // 全リセット（RLSにより自分のタスクだけがリセットされる）
  const handleReset = async () => {
    setTasks((prev) => prev.map((t) => ({ ...t, done: false })));
    const { error } = await supabase
      .from("tasks")
      .update({ done: false })
      .eq("user_id", user?.id);

    if (error) console.error("リセットエラー:", error.message);
  };

  const totalPoints = tasks
    .filter((task) => task.done)
    .reduce((sum, task) => sum + task.points, 0);

  const character = getCharacterStage(totalPoints);
  const progress = Math.min((totalPoints / 70) * 100, 100);

  if (authLoading) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-slate-400">読み込み中...</p>
      </main>
    );
  }

  // ▼ 未ログイン時の画面
  if (!user) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
        <div className="w-full max-w-sm bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div className="text-center mb-6">
            <div className="text-5xl mb-2">🥚</div>
            <h1 className="text-xl font-bold text-slate-800">エデュクエスト</h1>
            <p className="text-sm text-slate-500 mt-1">
              {isSignUp ? "新しいアカウントを作成" : "ログインして冒険をつづける"}
            </p>
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">メールアドレス</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">パスワード（6文字以上）</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                placeholder="••••••"
              />
            </div>

            {authMessage && (
              <p className="text-xs text-rose-500 font-medium">{authMessage}</p>
            )}

            <button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 rounded-lg text-sm transition-colors"
            >
              {isSignUp ? "アカウント登録" : "ログイン"}
            </button>
          </form>

          <button
            onClick={() => {
              setIsSignUp(!isSignUp);
              setAuthMessage("");
            }}
            className="w-full mt-4 text-xs text-indigo-600 hover:underline"
          >
            {isSignUp ? "すでにアカウントをお持ちの方はこちら" : "はじめての方はこちら（新規登録）"}
          </button>
        </div>
      </main>
    );
  }

  // ▼ ログイン後の画面
  return (
    <main className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="max-w-md mx-auto space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-slate-800">エデュクエスト</h1>
            <p className="text-xs text-slate-400">{user.email}</p>
          </div>
          <button
            onClick={handleLogout}
            className="text-xs text-slate-500 hover:text-slate-800 border border-slate-300 px-3 py-1.5 rounded-lg bg-white"
          >
            ログアウト
          </button>
        </div>

        {/* キャラ表示＆ポイントゲージカード */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 text-center">
          <div className="text-7xl mb-3 transition-transform duration-300 hover:scale-110">
            {character.emoji}
          </div>
          <div className="inline-block bg-indigo-100 text-indigo-700 text-xs font-semibold px-3 py-1 rounded-full mb-2">
            Lv.{character.level} {character.name}
          </div>
          <p className="text-sm text-slate-600 mb-4">「{character.message}」</p>

          <div className="flex justify-between text-sm font-semibold text-slate-700 mb-1">
            <span>獲得ポイント</span>
            <span>{totalPoints} pt</span>
          </div>
          <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden">
            <div
              className="bg-indigo-500 h-3 rounded-full transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-xs text-slate-400 mt-2 text-right">
            {totalPoints >= 70
              ? "MAXレベル到達！"
              : `次の進化まであと ${totalPoints >= 30 ? 70 - totalPoints : 30 - totalPoints} pt`}
          </p>
        </div>

        {/* タスク一覧 */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-bold text-slate-800">今日のクエスト</h2>
            <button
              onClick={handleReset}
              className="text-xs text-slate-400 hover:text-slate-600 underline"
            >
              リセット
            </button>
          </div>

          {tasksLoading ? (
            <p className="text-center text-sm text-slate-400 py-6">読み込み中...</p>
          ) : (
            <div className="space-y-3">
              {tasks.map((task) => (
                <button
                  key={task.id}
                  onClick={() => handleToggleTask(task)}
                  className={`w-full flex items-center justify-between p-4 rounded-xl border text-left transition-all ${
                    task.done
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-white border-slate-200 hover:border-indigo-300 text-slate-700"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-6 h-6 flex items-center justify-center rounded-full border text-xs font-bold ${
                        task.done
                          ? "bg-emerald-500 border-emerald-500 text-white"
                          : "border-slate-300"
                      }`}
                    >
                      {task.done ? "✓" : ""}
                    </span>
                    <span className={task.done ? "line-through opacity-75" : "font-medium"}>
                      {task.title}
                    </span>
                  </div>
                  <span className="text-sm font-bold text-indigo-600 whitespace-nowrap ml-2">
                    +{task.points} pt
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}