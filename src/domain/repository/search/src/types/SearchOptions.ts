export type SearchOptions = {
  filter: {
    nsfw?: boolean;
    serverTag?: boolean;
  };
  // Unset/false leaves the server tag out of what the term is matched against.
  includeServerTag?: boolean;
  alg?: ("exact" | "preflight")[];
  limit?: number;
  offset?: number;
};
