import { describe, expect, it } from "vitest";
import { scoreResponse } from "./scoring";

describe("scoreResponse", () => {
  it("scores a matching single-choice answer as correct", () => {
    const result = scoreResponse({
      answerMode: "single",
      validOptionKeys: ["A", "B", "C", "D"],
      correct: ["D"],
      response: ["D"],
      score: 1
    });

    expect(result).toEqual({ isCorrect: true, score: 1 });
  });

  it("scores multiple-choice answers as all-or-nothing sets", () => {
    expect(
      scoreResponse({
        answerMode: "multiple",
        validOptionKeys: ["A", "B", "C", "D"],
        correct: ["A", "C"],
        response: ["C", "A"],
        score: 2
      })
    ).toEqual({ isCorrect: true, score: 2 });

    expect(
      scoreResponse({
        answerMode: "multiple",
        validOptionKeys: ["A", "B", "C", "D"],
        correct: ["A", "C"],
        response: ["A"],
        score: 2
      })
    ).toEqual({ isCorrect: false, score: 0 });
  });

  it("rejects option keys that are not in the question payload", () => {
    expect(() =>
      scoreResponse({
        answerMode: "single",
        validOptionKeys: ["A", "B"],
        correct: ["A"],
        response: ["Z"],
        score: 1
      })
    ).toThrow(/非法选项/);
  });
});
