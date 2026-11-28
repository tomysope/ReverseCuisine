import { act, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { useAppStore } from "@/store/useAppStore";
import { encodeList } from "./share";
import { ShoppingListPage } from "./ShoppingListPage";

const renderAt = (url: string) =>
  render(
    <RouterProvider
      router={createMemoryRouter([{ path: "/liste", element: <ShoppingListPage /> }], {
        initialEntries: [url],
      })}
    />,
  );

describe("ShoppingListPage", () => {
  beforeEach(() => useAppStore.setState({ shopping: [], fridge: [] }));

  it("importe une liste reçue par lien et la range par rayon", () => {
    renderAt(`/liste?l=${encodeList([{ name: "Tomates" }, { name: "Lait", qty: "brique 1 L" }])}`);
    expect(screen.getByText("Tomates")).toBeInTheDocument();
    expect(screen.getByText("brique 1 L")).toBeInTheDocument();
    const aisles = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(aisles[0]).toMatch(/Crèmerie/);
  });

  it("coche un article puis le range dans le frigo", () => {
    act(() => useAppStore.getState().addToShopping([{ name: "Beurre" }]));
    renderAt("/liste");
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /Ranger les articles cochés/ }));
    expect(useAppStore.getState().fridge).toEqual(["Beurre"]);
    expect(useAppStore.getState().shopping).toHaveLength(0);
  });
});
