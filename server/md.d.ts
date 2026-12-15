// Markdown files are bundled as text (wrangler [[rules]] type = "Text").
declare module '*.md' {
  const text: string;
  export default text;
}
