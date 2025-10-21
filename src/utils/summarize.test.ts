import { summarize } from "./summarize";

describe("summarize", () => {
  it("should convert nested objects into YAML", () => {
    const input = {
      name: "test",
      nested: {
        foo: "bar",
        deep: { a: 1 },
      },
    };

    const result = summarize(input);

    // yaml.stringify adds a trailing newline
    const expected = `name: test
nested:
  foo: bar
  deep:
    a: 1
`;

    expect(result).toBe(expected);
  });

  it("should preserve arrays and primitives correctly", () => {
    const input = {
      string: "hello",
      number: 42,
      boolean: true,
      nullValue: null,
      list: [1, 2, { nested: "yes" }],
    };

    const result = summarize(input);

    const expected = `string: hello
number: 42
boolean: true
nullValue: null
list:
  - 1
  - 2
  - nested: yes
`;

    expect(result).toBe(expected);
  });
});
