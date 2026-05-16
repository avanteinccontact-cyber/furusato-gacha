"use client";

import { useState, useCallback } from "react";
import { runGacha, isUsingRealData, type GachaResult, type Product } from "@/lib/gacha";

function formatYen(amount: number): string {
  return `¥${amount.toLocaleString("ja-JP")}`;
}

type MatchLevel = "perfect" | "great" | "good" | "low";

function getMatchLevel(rate: number): MatchLevel {
  if (rate === 100) return "perfect";
  if (rate >= 95)  return "great";
  if (rate >= 80)  return "good";
  return "low";
}

const MATCH_CONFIG = {
  perfect: { icon: "🌟", label: "ぴったり！",   sub: "完璧な組み合わせ",     textClass: "text-yellow-400", barClass: "from-yellow-400 to-amber-400"   },
  great:   { icon: "✨", label: "ほぼぴったり！", sub: "惜しい！",             textClass: "text-green-400",  barClass: "from-green-400 to-emerald-400"  },
  good:    { icon: "👍", label: "まあまあ",       sub: "もう一度引いてみる？", textClass: "text-sky-400",    barClass: "from-sky-400 to-blue-400"       },
  low:     { icon: "🎰", label: "チャレンジ！",   sub: "再チャレンジしよう",   textClass: "text-slate-400",  barClass: "from-slate-400 to-gray-500"     },
} as const;

function MatchBadge({ rate }: { rate: number }) {
  const cfg = MATCH_CONFIG[getMatchLevel(rate)];
  return (
    <div className="text-center">
      <div className="text-3xl mb-1">{cfg.icon}</div>
      <div className={`font-bold text-lg leading-tight ${cfg.textClass}`}>{cfg.label}</div>
      <div className={`text-xs mt-0.5 opacity-70 ${cfg.textClass}`}>{cfg.sub}</div>
    </div>
  );
}

/** カードの外枠 – アフィリエイトURLがある場合は <a>、ない場合は <div> */
function CardShell({
  href,
  index,
  children,
}: {
  href?: string;
  index: number;
  children: React.ReactNode;
}) {
  const base =
    "animate-fadeInUp block bg-white/[0.08] backdrop-blur-md rounded-2xl p-5 border border-white/10 transition-all duration-300 hover:bg-white/[0.13]";

  const style = { animationDelay: `${index * 0.07}s` };

  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={`${base} hover:border-yellow-400/50 hover:scale-[1.03] cursor-pointer group`}
        style={style}
      >
        {children}
      </a>
    );
  }
  return (
    <div className={`${base} hover:border-white/20 cursor-default`} style={style}>
      {children}
    </div>
  );
}

function ProductCard({ product, index }: { product: Product; index: number }) {
  const href = product.affiliateUrl || product.itemUrl || undefined;
  const [imgError, setImgError] = useState(false);

  return (
    <CardShell href={href} index={index}>
      {/* サムネイル */}
      {product.imageUrl && !imgError ? (
        <div className="w-full aspect-square rounded-xl overflow-hidden mb-3 bg-white/5">
          <img
            src={product.imageUrl}
            alt={product.name}
            className="w-full h-full object-cover"
            onError={() => setImgError(true)}
          />
        </div>
      ) : (
        <div className="text-4xl mb-3">{product.emoji ?? "🎁"}</div>
      )}

      {/* 商品名 */}
      <h4 className="font-semibold text-white text-sm leading-snug mb-2 line-clamp-2">
        {product.name}
      </h4>

      {/* バッジ行 */}
      <div className="flex flex-wrap gap-1.5 mb-2">
        <span className="text-xs bg-purple-700/40 border border-purple-600/30 rounded-full px-2 py-0.5 text-purple-200">
          {product.genre}
        </span>
        {product.region && (
          <span className="text-xs bg-blue-700/40 border border-blue-600/30 rounded-full px-2 py-0.5 text-blue-200">
            📍 {product.region}
          </span>
        )}
        {product.shopName && !product.region && (
          <span className="text-xs bg-slate-700/40 border border-slate-600/30 rounded-full px-2 py-0.5 text-slate-300">
            🏪 {product.shopName}
          </span>
        )}
      </div>

      {/* 説明文（ダミーデータのみ） */}
      {product.description && (
        <p className="text-xs text-white/45 leading-relaxed mb-2 line-clamp-2">
          {product.description}
        </p>
      )}

      {/* レビュー（楽天データのみ） */}
      {product.reviewCount !== undefined && product.reviewCount > 0 && (
        <p className="text-xs text-white/40 mb-2">
          ⭐ {product.reviewAverage?.toFixed(1)} ({product.reviewCount.toLocaleString()}件)
        </p>
      )}

      {/* 価格 + リンク表示 */}
      <div className="flex items-center justify-between mt-auto pt-1">
        <div className="text-lg font-black text-yellow-400">{formatYen(product.price)}</div>
        {href && (
          <span className="text-xs text-blue-300 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
            楽天で見る →
          </span>
        )}
      </div>
    </CardShell>
  );
}

const QUICK_AMOUNTS = [30000, 50000, 100000, 200000];

export default function Home() {
  const [budgetStr, setBudgetStr] = useState("");
  const [result, setResult]       = useState<GachaResult | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);

  const budget   = parseInt(budgetStr.replace(/[^0-9]/g, ""), 10) || 0;
  const isValid  = budget >= 3000;

  const handleGacha = useCallback(async () => {
    if (!isValid || isSpinning) return;
    setIsSpinning(true);
    setResult(null);
    await new Promise<void>(r => setTimeout(r, 1500));
    setResult(runGacha(budget));
    setIsSpinning(false);
  }, [budget, isValid, isSpinning]);

  const matchLevel = result ? getMatchLevel(result.matchRate) : null;
  const matchCfg   = matchLevel ? MATCH_CONFIG[matchLevel] : null;

  return (
    <main className="min-h-screen bg-gradient-to-br from-indigo-950 via-purple-950 to-slate-900 text-white">
      {/* 背景グロー */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-32 left-1/3 w-[600px] h-[600px] bg-purple-600/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-indigo-600/10 rounded-full blur-3xl" />
      </div>

      <div className="relative">
        {/* ヘッダー */}
        <div className="text-center pt-14 pb-8 px-4">
          <div className="text-7xl mb-5 select-none">🎰</div>
          <h1 className="text-5xl md:text-6xl font-black mb-2 bg-gradient-to-r from-yellow-300 via-orange-400 to-red-400 bg-clip-text text-transparent">
            ふるさと納税
          </h1>
          <h2 className="text-2xl md:text-3xl font-bold text-white/90 mb-4">
            金額ぴったりガチャ
          </h2>
          <p className="text-purple-300 text-sm md:text-base max-w-sm mx-auto leading-relaxed">
            寄付の上限金額を入力して、お得な返礼品の組み合わせをランダムに引こう！
          </p>

          {/* データソース表示 */}
          <div className="mt-3 inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full border border-white/10 bg-white/5">
            {isUsingRealData ? (
              <>
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                <span className="text-green-300">楽天ふるさと納税データを使用中</span>
              </>
            ) : (
              <>
                <span className="w-1.5 h-1.5 rounded-full bg-yellow-400" />
                <span className="text-yellow-300">サンプルデータを使用中</span>
              </>
            )}
          </div>
        </div>

        {/* 入力カード */}
        <div className="max-w-lg mx-auto px-4 mb-10">
          <div className="bg-white/5 backdrop-blur-xl rounded-3xl p-6 border border-white/10 shadow-2xl">
            <label className="block text-sm font-semibold text-purple-200 mb-3">
              💰 寄付の上限金額を入力
            </label>

            <div className="relative mb-4">
              <input
                type="number"
                value={budgetStr}
                onChange={e => setBudgetStr(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleGacha()}
                placeholder="50000"
                min="3000"
                className="w-full bg-white/[0.08] border border-white/15 rounded-2xl px-5 py-4 pr-14 text-2xl font-bold text-white placeholder:text-white/20 focus:outline-none focus:border-yellow-400/60 focus:ring-2 focus:ring-yellow-400/15 transition-all [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
              <span className="absolute right-5 top-1/2 -translate-y-1/2 text-xl text-white/40 font-medium pointer-events-none">
                円
              </span>
            </div>

            {/* クイック選択 */}
            <div className="mb-4">
              <p className="text-xs text-purple-400 mb-2">よく使われる金額</p>
              <div className="grid grid-cols-4 gap-2">
                {QUICK_AMOUNTS.map(amount => (
                  <button
                    key={amount}
                    onClick={() => setBudgetStr(String(amount))}
                    className={`text-sm py-2 rounded-xl border font-medium transition-all duration-150 ${
                      budget === amount
                        ? "bg-yellow-400/15 border-yellow-400/50 text-yellow-300"
                        : "bg-white/5 border-white/10 text-white/60 hover:bg-white/10 hover:border-white/25 hover:text-white/90"
                    }`}
                  >
                    {(amount / 10000).toLocaleString()}万
                  </button>
                ))}
              </div>
            </div>

            {budgetStr && !isValid && (
              <p className="text-red-400 text-xs mb-3">
                ⚠️ 3,000円以上を入力してください
              </p>
            )}

            <button
              onClick={handleGacha}
              disabled={!isValid || isSpinning}
              className={`w-full py-5 rounded-2xl text-xl font-black select-none transition-all duration-200 ${
                isValid && !isSpinning
                  ? "bg-gradient-to-r from-red-500 via-orange-500 to-yellow-500 hover:brightness-110 shadow-lg shadow-orange-600/20 hover:shadow-orange-500/40 hover:scale-[1.02] active:scale-[0.98]"
                  : "bg-white/[0.08] text-white/25 cursor-not-allowed"
              }`}
            >
              {isSpinning ? (
                <span className="flex items-center justify-center gap-3">
                  <span className="inline-block animate-spin">🎰</span>
                  ガチャ中...
                </span>
              ) : (
                "🎰 ガチャを回す！"
              )}
            </button>
          </div>
        </div>

        {isSpinning && (
          <div className="text-center mb-8">
            <p className="text-purple-300 text-sm animate-pulse">最適な組み合わせを検索中...</p>
          </div>
        )}

        {/* 結果 */}
        {result && !isSpinning && (
          <div className="max-w-5xl mx-auto px-4 pb-20">
            {/* サマリーカード */}
            <div className="animate-scaleIn bg-white/5 backdrop-blur-xl rounded-3xl p-6 border border-white/10 shadow-2xl mb-8">
              <h3 className="text-base font-bold text-purple-200 mb-5 flex items-center gap-2">
                <span>📊</span> ガチャ結果
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
                {(
                  [
                    { label: "合計金額", value: formatYen(result.total) },
                    { label: "上限金額", value: formatYen(budget) },
                    { label: "残り",     value: formatYen(result.remaining) },
                  ] as const
                ).map(({ label, value }) => (
                  <div key={label} className="bg-white/5 rounded-2xl p-4 text-center">
                    <div className="text-xs text-purple-400 mb-1">{label}</div>
                    <div className="text-xl font-black text-white">{value}</div>
                  </div>
                ))}
                <div className="bg-white/5 rounded-2xl p-4">
                  <div className="text-xs text-purple-400 mb-1 text-center">ぴったり度</div>
                  <MatchBadge rate={result.matchRate} />
                </div>
              </div>

              {/* 達成率バー */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-purple-400">
                  <span>0円</span>
                  <span className={`font-bold ${matchCfg?.textClass ?? ""}`}>
                    {result.matchRate}%
                  </span>
                  <span>{formatYen(budget)}</span>
                </div>
                <div className="bg-white/[0.08] rounded-full h-3 overflow-hidden">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${matchCfg?.barClass ?? "from-slate-400 to-gray-500"} transition-all duration-1000 ease-out`}
                    style={{ width: `${result.matchRate}%` }}
                  />
                </div>
              </div>
            </div>

            {/* 商品一覧ヘッダー */}
            <div className="flex items-center justify-between mb-4 px-1">
              <h3 className="text-base font-bold text-purple-200">
                🎁 選ばれた返礼品（{result.selectedItems.length}点）
              </h3>
              <span className="text-sm text-purple-400">合計 {formatYen(result.total)}</span>
            </div>

            {result.selectedItems.length > 0 ? (
              <>
                {isUsingRealData && (
                  <p className="text-xs text-purple-400/70 mb-4 px-1">
                    ※ 商品カードをクリックすると楽天市場の商品ページが開きます（アフィリエイトリンク）
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {result.selectedItems.map((item, i) => (
                    <ProductCard key={String(item.id)} product={item} index={i} />
                  ))}
                </div>
              </>
            ) : (
              <div className="text-center py-16 text-purple-400">
                <div className="text-5xl mb-4">😔</div>
                <p className="font-medium">この金額では返礼品を選択できませんでした</p>
                <p className="text-sm mt-1 opacity-70">3,000円以上の金額で再試行してください</p>
              </div>
            )}

            <div className="text-center mt-12">
              <button
                onClick={handleGacha}
                className="px-10 py-4 rounded-2xl bg-gradient-to-r from-purple-600 to-blue-600 hover:brightness-110 font-bold text-lg transition-all duration-200 hover:scale-105 active:scale-95 shadow-lg shadow-purple-700/20"
              >
                🔄 もう一度引く
              </button>
            </div>
          </div>
        )}

        {/* フッター */}
        <div className="text-center pb-8 px-4 space-y-1">
          {!isUsingRealData && (
            <p className="text-yellow-500/70 text-xs">
              💡 実データに切り替えるには: <code className="bg-white/10 px-1.5 py-0.5 rounded">node scripts/fetch-rakuten-data.js</code>
            </p>
          )}
          <p className="text-purple-600/60 text-xs">
            ※ 商品情報はすべて楽天市場の情報です。価格・在庫状況は変動する場合があります。
          </p>
        </div>
      </div>
    </main>
  );
}
