import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, api } from "../services/api";
import { validateField } from "../utils/limits";
import ManualForm from "./ManualForm";

const fill = async (v: [string, string, string, string]) => {
  const u = userEvent.setup();
  for (const [id, val] of [["soil_moisture", v[0]], ["temperature", v[1]], ["humidity", v[2]], ["light_intensity", v[3]]]) {
    const el = document.getElementById(id) as HTMLInputElement;
    await u.clear(el);
    if (val) await u.type(el, val);
  }
  return u;
};
const setup = () => render(<MemoryRouter><ManualForm /></MemoryRouter>);

describe("validateField", () => {
  it("accepts in-range numbers and rejects bad input", () => {
    expect(validateField("soil_moisture", "55")).toBeNull();
    expect(validateField("soil_moisture", "")).toBe("Required");
    expect(validateField("soil_moisture", "abc")).toBe("Enter a number");
    expect(validateField("temperature", "70")).toMatch(/between -10 and 60/);
    expect(validateField("humidity", "-1")).toMatch(/between 0 and 100/);
  });
});

describe("ManualForm", () => {
  beforeEach(() => { vi.restoreAllMocks(); });

  it("shows validation errors and does not call the API for invalid input", async () => {
    const spy = vi.spyOn(api, "predict");
    setup();
    const u = await fill(["150", "", "50", "60"]);
    await u.click(screen.getByRole("button", { name: /analyze plant/i }));
    expect(await screen.findByText("Must be between 0 and 100")).toBeInTheDocument();
    expect(screen.getByText("Required")).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it("shows the prediction returned by the backend", async () => {
    vi.spyOn(api, "predict").mockResolvedValue({
      predicted_class: "Water Stress", probabilities: { "Water Stress": 0.8, Healthy: 0.15, "Heat Stress": 0.05 }, confidence: 0.8,
      probability_note: "n", model_version: "v1", model_algorithm: "SVM", trained_on_synthetic: true, interpretation: "Looks like water stress.",
      warnings: ["Model was trained on SYNTHETIC demo data"], input: { soil_moisture: 20, temperature: 30, humidity: 50, light_intensity: 60 }, timestamp: "2026-01-01T00:00:00Z", source: "MANUAL",
    });
    setup();
    const u = await fill(["20", "30", "50", "60"]);
    await u.click(screen.getByRole("button", { name: /analyze plant/i }));
    expect((await screen.findAllByText("Water Stress")).length).toBeGreaterThan(0);
    expect(screen.getByText("Looks like water stress.")).toBeInTheDocument();
    expect(screen.getByText(/SYNTHETIC demo data/)).toBeInTheDocument();
  });

  it("shows 'ML model not trained yet' instead of inventing a prediction", async () => {
    vi.spyOn(api, "predict").mockRejectedValue(new ApiError(409, "MODEL_NOT_TRAINED", "ML model not trained yet."));
    setup();
    const u = await fill(["20", "30", "50", "60"]);
    await u.click(screen.getByRole("button", { name: /analyze plant/i }));
    await waitFor(() => expect(screen.getByText(/ML model not trained yet/i)).toBeInTheDocument());
    expect(screen.queryByText("Healthy")).not.toBeInTheDocument();
  });

  it("reset clears the form", async () => {
    setup();
    const u = await fill(["20", "30", "50", "60"]);
    await u.click(screen.getByRole("button", { name: /reset/i }));
    expect((document.getElementById("soil_moisture") as HTMLInputElement).value).toBe("");
  });
});

describe("api offline handling", () => {
  it("turns a network failure into BACKEND_OFFLINE", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(api.status()).rejects.toMatchObject({ code: "BACKEND_OFFLINE" });
    vi.unstubAllGlobals();
  });
});
