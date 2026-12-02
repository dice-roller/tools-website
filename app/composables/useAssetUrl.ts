export function useAssetUrl(path: string): string {
  const { assetsBaseUrl } = useRuntimeConfig().public;

  return `${assetsBaseUrl.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}
