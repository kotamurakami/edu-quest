"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Task = {
  id: number;
  title: string;
  points: number;
  done: boolean;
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
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  // 画面を開いたときにSupabaseからデータを取得する
  useEffect(() => {
    const fetchTasks = async () => {
      const { data, error } = await supabase
        .from("tasks")
        .select("*")
        .order("id", { ascending: true });

      if (error) {
        console.error("データ取得エラー:", error.message, error.details, error.hint);
      } else if (data) {
        setTasks(data);
      }
      setLoading(false);
    };

    fetchTasks();
  }, []);

  // 達成済みタスクの合計ポイントを自動計算
  const totalPoints = tasks
    .filter((task) => task.done)
    .reduce((sum, task) => sum + task.points, 0);

  const character = getCharacterStage(totalPoints);
  const progress = Math.min((totalPoints / 70) * 100, 100);

  // タスク達成ボタンを押したときの処理（DBも更新する）
  const handleToggleTask = async (task: Task) => {
    const nextDone = !task.done;

    // 1. まず画面をサクサク更新
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, done: nextDone } : t))
    );

    // 2. 裏側でSupabaseのデータを更新
    const { error } = await supabase
      .from("tasks")
      .update({ done: nextDone })
      .eq("id", task.id);

    if (error) {
      console.error("更新エラー:", error);
    }
  };

  // 全リセット（DBもすべて未達成に戻す）
  const handleReset = async () => {
    setTasks((prev) => prev.map((t) => ({ ...t, done: false })));

    const { error } = await supabase
      .from("tasks")
      .update({ done: false })
      .neq("id", 0); // 全件を対象にする

    if (error) {
      console.error("リセットエラー:", error);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="max-w-md mx-auto space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-slate-800">エデュクエスト（DB連動）</h1>
          <p className="text-sm text-slate-500 mt-1">今日のクエストを達成してキャラを育てよう</p>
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

          {loading ? (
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