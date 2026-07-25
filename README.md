# Not Angry, just Automate

Agent Forge AI Hackathon: Tokyo 向けのデモです。OpenAI Realtime APIを使った音声AIエージェントが、
Wi-Fi工事の日程調整の電話を人間の相手役とリアルタイムに会話して進めます。

## ツールの役割

| ツール | 役割 |
|---|---|
| OpenAI Realtime API | 音声対話の中核（主軸） |
| ai& | 通話後の要約・次アクション提案 |
| GMI Cloud | ai&要約の独立検証、緊急時の代替生成 |
| Nosana | 通話の対応品質スコアリング |
| Qwen Cloud | 依頼フォームの添付画像から視覚特徴を抽出 |
| Daytona | 日程調整結果のICS構造化データ生成（隔離サンドボックス） |
| Qoder | 開発支援・テスト作成・ドキュメント・プレゼン資料作成（ランタイム外） |

## セットアップ

```bash
npm install
cp .env.example .env.local
npm run dev
```

`.env.local` にキーがなくても、Realtime API以外は全てローカルフォールバックで動作します。

## テスト

```bash
npm test
npx tsx scripts/check-integrations.ts
```

## デプロイ

Vercelにこのリポジトリを接続し、`.env.example` の変数をConfig Varsに設定してください。
