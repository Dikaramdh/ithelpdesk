declare interface URLPatternOptions {
  ignoreCase?: boolean;
}

declare type URLPatternInput = string | Record<string, string | undefined>;

declare class URLPattern {
  constructor(input?: URLPatternInput, baseURL?: string | URL, options?: URLPatternOptions);
  test(input?: string | URL, baseURL?: string): boolean;
}
