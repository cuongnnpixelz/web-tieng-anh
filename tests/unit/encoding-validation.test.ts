import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  hasCorruptedEncoding,
  validateContent,
} from "../../src/features/imports/content-validation";

const examplePath = path.join(
  process.cwd(),
  "templates",
  "reading-import-example.json",
);
const loadExample = () => JSON.parse(readFileSync(examplePath, "utf8"));

describe("Vietnamese encoding corruption guard", () => {
  it("flags corrupted question-mark Vietnamese text and Unicode replacement characters", () => {
    expect(
      hasCorruptedEncoding(
        "Bi?n ghi t?n c? khu v?n ph?ng v? li?t k? ??n v? theo b?n t?a nh?.",
      ),
    ).toBe(true);
    expect(hasCorruptedEncoding("l?i v?o")).toBe(true);
    expect(hasCorruptedEncoding("Thư viện sẽ mở lại \uFFFD thứ Hai.")).toBe(
      true,
    );
  });

  it("allows valid Vietnamese, English questions, and URLs with query strings", () => {
    expect(
      hasCorruptedEncoding(
        "Biển ghi tên cả khu văn phòng và liệt kê đơn vị theo bốn tòa nhà để người đến tìm đúng nơi.",
      ),
    ).toBe(false);
    expect(
      hasCorruptedEncoding("Where would the sign most likely be found?"),
    ).toBe(false);
    expect(
      hasCorruptedEncoding("Các thành viên nên sử dụng lối vào nào?"),
    ).toBe(false);
    expect(
      hasCorruptedEncoding(
        "Visit https://example.com/schedule?room=101&day=mon for details.",
      ),
    ).toBe(false);
  });

  it("accepts the repaired reading-import-example.json template with zero encoding errors", () => {
    const result = validateContent(loadExample(), new Map());
    expect(
      result.issues.filter((i) => i.code === "ENCODING_CORRUPTED_TEXT"),
    ).toHaveLength(0);
  });

  it("blocks packages containing corrupted Vietnamese explanations", () => {
    const pkg = loadExample();
    pkg.questions[0].explanation =
      "Bi?n ghi t?n c? khu v?n ph?ng v? li?t k? ??n v?.";
    const result = validateContent(pkg, new Map());
    expect(
      result.issues.some((i) => i.code === "ENCODING_CORRUPTED_TEXT"),
    ).toBe(true);
  });
});
