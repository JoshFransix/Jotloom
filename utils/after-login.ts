const PAGE = "jotloom_after_login";

/** Survives signing in with Google, which leaves the site for a moment. */
export const returnAfterLogin = (page: string) =>
  sessionStorage.setItem(PAGE, page);

export function pageAfterLogin() {
  const page = sessionStorage.getItem(PAGE) ?? "/dashboard";
  sessionStorage.removeItem(PAGE);
  return page;
}
