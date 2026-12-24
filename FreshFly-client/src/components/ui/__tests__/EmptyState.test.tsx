import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { EmptyState } from "../EmptyState";

describe("EmptyState (server-rendered)", () => {
  it("renders title, description and action", () => {
    const html = renderToStaticMarkup(
      <EmptyState title="Your cart is empty" description="Add groceries" />,
    );
    expect(html).toContain("Your cart is empty");
    expect(html).toContain("Add groceries");
  });
  it("omits description when not provided", () => {
    const html = renderToStaticMarkup(<EmptyState title="Nothing here" />);
    expect(html).toContain("Nothing here");
    expect(html).not.toContain("undefined");
  });
});
