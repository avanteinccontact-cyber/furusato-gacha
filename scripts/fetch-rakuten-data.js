#!/usr/bin/env node
/**
 * ふるさと納税商品データ取得スクリプト
 *
 * 楽天市場商品検索APIからふるさと納税商品を取得し、
 * src/lib/rakuten-products.json に保存します。
 *
 * 使い方:
 *   node scripts/fetch-rakuten-data.js
 *
 * 事前に .env.local に以下を設定してください:
 *   NEXT_PUBLIC_RAKUTEN_APPLICATION_ID="..."
 *   NEXT_PUBLIC_RAKUTEN_AFFILIATE_ID="..."     (アフィリエイトURL生成に必要)
 */

'use strict';

const fs   = require('fs');
const path = require('path');

// ── .env.local を読み込む ─────────────────────────────────────────────────────
function loadEnvLocal() {
  const envPath = path.resolve(__dirname, '../.env.local');
  try {
    const content = fs.readFileSync(envPath, 'utf-8');
    for (const line of content.split('\n')) {
      const m = line.match(/^([^#=\s][^=]*)=(.*)$/);
      if (!m) continue;
      const key = m[1].trim();
      const val = m[2].trim().replace(/^["']|["']$/g, '');
      if (!process.env[key]) process.env[key] = val;
    }
  } catch {
    // .env.local が存在しない場合は無視（環境変数を直接使用）
  }
}
loadEnvLocal();

const APPLICATION_ID = process.env.NEXT_PUBLIC_RAKUTEN_APPLICATION_ID ?? '';
const AFFILIATE_ID   = process.env.NEXT_PUBLIC_RAKUTEN_AFFILIATE_ID   ?? '';

// 動作確認: アプリIDが未設定またはダミー値の場合はエラー
if (
  !APPLICATION_ID ||
  APPLICATION_ID.startsWith('あなた') ||
  APPLICATION_ID === 'your-application-id'
) {
  console.error('');
  console.error('❌  NEXT_PUBLIC_RAKUTEN_APPLICATION_ID が設定されていません。');
  console.error('    .env.local を開き、実際の楽天アプリIDを入力してください。');
  console.error('    取得先: https://webservice.rakuten.co.jp/');
  console.error('');
  process.exit(1);
}

// ── 設定 ─────────────────────────────────────────────────────────────────────
// 価格帯ごとに分けて検索することで、1価格帯あたりの件数上限 (3000件) を回避しつつ
// バランスよく商品を取得できる。
const PRICE_RANGES = [
  { min: 3000,  max: 4999  },
  { min: 5000,  max: 7999  },
  { min: 8000,  max: 11999 },
  { min: 12000, max: 16999 },
  { min: 17000, max: 24999 },
  { min: 25000, max: 39999 },
  { min: 40000, max: 100000 },
];

// ページあたり件数 (APIの上限は30)
const HITS_PER_PAGE   = 30;
// 1価格帯あたりの最大ページ数 (30件 × 10 = 最大300件/価格帯)
const PAGES_PER_RANGE = 10;
// 楽天API の無料枠レート制限: 1リクエスト/秒
const DELAY_MS        = 1200;
// 出力先
const OUTPUT_PATH = path.resolve(__dirname, '../src/lib/rakuten-products.json');

// ── ジャンル判定 ──────────────────────────────────────────────────────────────
const GENRE_PATTERNS = [
  { genre: '肉類',
    keywords: ['牛', '豚', '鶏', '羊', 'ラム', '馬肉', '鴨', 'ジビエ', 'ステーキ',
               'しゃぶしゃぶ', 'すき焼き', 'ハンバーグ', '焼肉', 'BBQ', 'バーベキュー',
               'ベーコン', 'ソーセージ', 'ハム', '黒毛和牛', '和牛'] },
  { genre: '魚介類',
    keywords: ['魚', '鮭', 'サーモン', 'まぐろ', 'マグロ', 'カニ', 'かに', 'エビ', 'えび',
               'ホタテ', 'ほたて', 'いくら', 'うに', 'ウニ', '明太子', 'たこ', 'タコ',
               'いか', 'イカ', '鯛', 'ぶり', 'ブリ', '鰹', '鯖', '海鮮', '刺身', '海老',
               '帆立', 'ズワイガニ', '毛蟹', 'タラバガニ'] },
  { genre: '果物',
    keywords: ['いちご', 'イチゴ', 'メロン', 'りんご', 'リンゴ', 'みかん', 'ミカン',
               'もも', 'モモ', 'ぶどう', 'ブドウ', 'さくらんぼ', 'マンゴー', 'パイナップル',
               '梨', 'なし', '桃', '柿', 'かき', 'フルーツ', '果物', '苺', 'すいか'] },
  { genre: '米・穀物',
    keywords: ['米', 'こめ', 'コメ', 'コシヒカリ', 'あきたこまち', 'ひとめぼれ',
               '玄米', '白米', 'もち米', 'ゆめぴりか', 'ななつぼし', 'はえぬき'] },
  { genre: 'お酒',
    keywords: ['日本酒', '焼酎', 'ビール', 'ワイン', 'ウイスキー', '泡盛', 'シャンパン',
               'スパークリング', '地酒', '吟醸', '大吟醸', '純米', 'ウォッカ', '梅酒',
               'クラフトビール', 'リキュール'] },
  { genre: 'スイーツ',
    keywords: ['ケーキ', 'スイーツ', 'チョコ', 'クッキー', 'プリン', 'アイス', 'ソフトクリーム',
               'シュークリーム', 'マカロン', 'バウムクーヘン', 'タルト', 'チーズケーキ',
               '和菓子', 'どら焼き', '羊羹', '大福', 'もなか', 'せんべい', 'カステラ'] },
  { genre: '野菜',
    keywords: ['野菜', 'トマト', 'にんじん', 'キャベツ', 'レタス', '玉ねぎ', 'じゃがいも',
               'さつまいも', 'かぼちゃ', 'ほうれん草', 'ブロッコリー', '大根', 'ごぼう',
               'ネギ', 'アスパラ', 'とうもろこし', '枝豆'] },
  { genre: '乳製品',
    keywords: ['チーズ', 'バター', 'ヨーグルト', 'アイスクリーム', 'クリーム', '牛乳',
               'ミルク', 'ソフトチーズ'] },
  { genre: '工芸品',
    keywords: ['焼き物', '陶器', '磁器', '漆器', '箸', '茶碗', '急須', '鉄器',
               '染め物', '織物', '木工', '民芸', '工芸', '有田焼', '輪島塗', '南部鉄器',
               '備前焼', '美濃焼', '九谷焼'] },
  { genre: '食品',
    keywords: ['ラーメン', 'うどん', '蕎麦', 'そば', 'パスタ', '醤油', '味噌', '出汁',
               'だし', '漬物', 'つくだ煮', '佃煮', '海苔', 'のり', 'ふりかけ',
               '調味料', '惣菜', '加工食品', 'レトルト', '缶詰'] },
];

function classifyGenre(itemName) {
  for (const { genre, keywords } of GENRE_PATTERNS) {
    if (keywords.some(kw => itemName.includes(kw))) return genre;
  }
  return 'その他';
}

// ── Rakuten API 呼び出し ───────────────────────────────────────────────────────
const API_BASE = 'https://app.rakuten.co.jp/services/api/IchibaItem/Search/20170706';

async function fetchPage({ min, max, page }) {
  const params = new URLSearchParams({
    applicationId: APPLICATION_ID,
    keyword:       'ふるさと納税',
    minPrice:      String(min),
    maxPrice:      String(max),
    hits:          String(HITS_PER_PAGE),
    page:          String(page),
    sort:          '-reviewCount',  // レビュー数順（人気商品優先）
    imageFlag:     '1',
    format:        'json',
    availability:  '1',            // 販売中のみ
  });

  // アフィリエイトIDが設定されている場合のみ付与
  if (AFFILIATE_ID && !AFFILIATE_ID.startsWith('あなた')) {
    params.set('affiliateId', AFFILIATE_ID);
  }

  const res = await fetch(`${API_BASE}?${params}`);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`);
  }
  const data = await res.json();
  if (data.error) {
    throw new Error(`API Error [${data.error}]: ${data.error_description ?? ''}`);
  }
  return data;
}

function parseItem(raw) {
  const item = raw.Item ?? raw;

  // 画像URLの整形（?_ex= パラメータを除去してオリジナルサイズを取得）
  const rawImageUrl =
    item.mediumImageUrls?.[0]?.imageUrl ??
    item.smallImageUrls?.[0]?.imageUrl  ??
    '';
  const imageUrl = rawImageUrl.replace(/\?_ex=\d+x\d+$/, '');

  // アフィリエイトURLの決定（APIレスポンス優先、なければ商品URL）
  const affiliateUrl = item.affiliateUrl && item.affiliateUrl.length > 0
    ? item.affiliateUrl
    : (item.itemUrl ?? '');

  return {
    id:            item.itemCode  ?? '',
    name:          item.itemName  ?? '',
    price:         item.itemPrice ?? 0,
    imageUrl,
    shopName:      item.shopName  ?? '',
    itemUrl:       item.itemUrl   ?? '',
    affiliateUrl,
    genre:         classifyGenre(item.itemName ?? ''),
    reviewAverage: item.reviewAverage ?? 0,
    reviewCount:   item.reviewCount   ?? 0,
  };
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

// ── メイン ────────────────────────────────────────────────────────────────────
async function main() {
  console.log('');
  console.log('🎰  ふるさと納税 商品データ取得スクリプト');
  console.log('────────────────────────────────────────────');
  console.log(`📦  ApplicationID : ${APPLICATION_ID.slice(0, 8)}...`);
  if (AFFILIATE_ID && !AFFILIATE_ID.startsWith('あなた')) {
    console.log(`🔗  AffiliateID  : ${AFFILIATE_ID.slice(0, 8)}...`);
  } else {
    console.log('⚠️   AffiliateID  : 未設定（アフィリエイトURLなしで取得します）');
  }
  console.log(`📁  出力先       : ${OUTPUT_PATH}`);
  console.log('');

  const allProducts = [];
  const seenIds     = new Set();
  let totalRequests = 0;

  for (const range of PRICE_RANGES) {
    const label = `¥${range.min.toLocaleString()} 〜 ¥${range.max.toLocaleString()}`;
    console.log(`💴  価格帯: ${label}`);

    for (let page = 1; page <= PAGES_PER_RANGE; page++) {
      totalRequests++;
      try {
        process.stdout.write(`   [${page}/${PAGES_PER_RANGE}] 取得中... `);
        const data = await fetchPage({ ...range, page });

        let added = 0;
        for (const raw of data.Items ?? []) {
          const item = parseItem(raw);
          if (item.id && !seenIds.has(item.id) && item.price > 0 && item.name.length > 0) {
            seenIds.add(item.id);
            allProducts.push(item);
            added++;
          }
        }

        const totalPages = data.pageCount ?? 1;
        console.log(`${added}件追加  (累計: ${allProducts.length}件)`);

        if (page >= totalPages) {
          console.log(`   → この価格帯はページ ${page} で終了`);
          break;
        }
      } catch (err) {
        console.error(`\n   ⚠️  エラー: ${err.message}`);
        await sleep(DELAY_MS * 3);
      }

      if (page < PAGES_PER_RANGE) await sleep(DELAY_MS);
    }

    console.log('');
    await sleep(DELAY_MS);
  }

  // 出力ディレクトリ確認
  const outDir = path.dirname(OUTPUT_PATH);
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  // JSON 保存
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(allProducts, null, 2), 'utf-8');

  console.log('────────────────────────────────────────────');
  console.log(`✅  完了！ ${allProducts.length}件を保存しました`);
  console.log(`📡  API リクエスト数: ${totalRequests}回`);
  console.log('');
  console.log('👉  次のステップ:');
  console.log('    開発サーバーを再起動してください: npm run dev');
  console.log('');
}

main().catch(err => {
  console.error('\n💥 Fatal error:', err.message);
  process.exit(1);
});
