import { GTProvider, initializeGT } from "gt-react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vite-plus/test";
import ChatMarkdown from "./ChatMarkdown";

beforeAll(() => {
  initializeGT({ defaultLocale: "en", locales: ["en"] });
});

function renderChatMarkdown(text: string): string {
  return renderToStaticMarkup(
    <GTProvider locale="en" translations={{}}>
      <ChatMarkdown text={text} cwd={undefined} />
    </GTProvider>,
  );
}

describe("ChatMarkdown LaTeX Math Support", () => {
  it("renders inline LaTeX math expressions by default", () => {
    const markdown =
      "The temperature difference is $\\Delta T = T_{\\text{final}} - T_{\\text{initial}}$.";
    const html = renderChatMarkdown(markdown);

    expect(html).toContain('data-markdown-math="inline"');
    expect(html).toContain(
      'data-markdown-copy="\\(\\Delta T = T_{\\text{final}} - T_{\\text{initial}}\\)"',
    );
    expect(html).toContain("<svg");
  });

  it("renders multiline display/block LaTeX math expressions by default", () => {
    const markdown = "$$\n\\Delta T = T_{\\text{hot}} - T_{\\text{cold}}\n$$";
    const html = renderChatMarkdown(markdown);

    expect(html).toContain('data-markdown-math="display"');
    expect(html).toContain("chat-markdown-math-display");
    expect(html).toContain("<svg");
  });

  it("renders complex equations with fractions and symbols", () => {
    const markdown =
      "$$\nQ = m \\cdot c \\cdot \\Delta T \\implies \\Delta T = \\frac{Q}{m \\cdot c}\n$$";
    const html = renderChatMarkdown(markdown);

    expect(html).toContain('data-markdown-math="display"');
    expect(html).toContain("<svg");
    expect(html).toContain("\\frac{Q}{m \\cdot c}");
  });
});
