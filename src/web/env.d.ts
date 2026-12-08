/** Bun bundles CSS imports; TypeScript only needs to know they exist. */
declare module "*.css";
/** Text files imported with { type: "text" }. */
declare module "*.kl" {
  const text: string;
  export default text;
}
