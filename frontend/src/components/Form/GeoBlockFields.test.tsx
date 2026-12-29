import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Form, Formik } from "formik";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GeoBlockFields } from "./GeoBlockFields";

vi.mock("src/context", () => ({ useLocaleState: () => ({ locale: "en" }) }));

const renderFields = (geoMode: string, geoCountries: string[] = []) => {
	const onSubmit = vi.fn();
	render(
		<Formik initialValues={{ geoMode, geoCountries }} onSubmit={(values) => onSubmit(values)}>
			<Form>
				<GeoBlockFields />
				<button type="submit">Save</button>
			</Form>
		</Formik>,
	);
	return onSubmit;
};

describe("GeoBlockFields", () => {
	afterEach(cleanup);

	it("only shows the countries once a mode is chosen", async () => {
		renderFields("off");
		expect(screen.queryAllByRole("checkbox")).toHaveLength(0);

		fireEvent.change(screen.getByRole("combobox"), { target: { value: "allow" } });

		await waitFor(() => expect(screen.getAllByRole("checkbox").length).toBeGreaterThan(240));
	});

	it("submits the ticked countries", async () => {
		const onSubmit = renderFields("allow", ["IE"]);

		fireEvent.click(screen.getByRole("checkbox", { name: /France/ }));
		fireEvent.click(screen.getByRole("checkbox", { name: /Ireland/ }));
		fireEvent.click(screen.getByRole("button", { name: "Save" }));

		await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({ geoMode: "allow", geoCountries: ["FR"] }));
	});

	it("searches by name without accents, and by code", () => {
		renderFields("block");
		const search = screen.getByRole("searchbox");

		fireEvent.change(search, { target: { value: "reunion" } });
		expect(screen.getAllByRole("checkbox")).toHaveLength(1);

		fireEvent.change(search, { target: { value: "IE" } });
		expect(screen.getByRole("checkbox", { name: /Ireland/ })).toBeTruthy();
	});

	it("warns when nothing is allowed", () => {
		renderFields("allow");
		expect(screen.getByRole("alert")).toBeTruthy();
	});
});
