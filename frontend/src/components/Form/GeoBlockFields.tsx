import { IconX } from "@tabler/icons-react";
import { countries as flagCodes } from "country-flag-icons";
import { Field, useFormikContext } from "formik";
import { useMemo, useState } from "react";
import { Flag } from "src/components";
import { useLocaleState } from "src/context";
import { intl, T } from "src/locale";
import styles from "./GeoBlockFields.module.css";

// Flags that no visitor is ever located to: islands listed under Saint Helena or Spain, the EU,
// and codes that aren't countries
const NOT_LOCATABLE = ["AC", "EU", "IC", "TA", "XA", "XC", "XO"];
const COUNTRY_CODES = flagCodes.filter((code) => code.length === 2 && !NOT_LOCATABLE.includes(code));

// So that "Reunion" finds "Réunion"
const searchable = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export const useCountries = () => {
	const { locale } = useLocaleState();
	return useMemo(() => {
		const names = new Intl.DisplayNames([locale || "en"], { type: "region" });
		return COUNTRY_CODES.map((code) => ({ code, name: names.of(code) || code })).sort((a, b) =>
			a.name.localeCompare(b.name, locale),
		);
	}, [locale]);
};

interface Props {
	// Adds the option to follow the universal setting
	forHost?: boolean;
}
export function GeoBlockFields({ forHost = false }: Props) {
	const countries = useCountries();
	const { values, setFieldValue } = useFormikContext<any>();
	const [search, setSearch] = useState("");

	const mode: string = values.geoMode;
	const selected: string[] = values.geoCountries;

	const term = searchable(search.trim());
	const visible = countries.filter(
		({ code, name }) => searchable(name).includes(term) || code.toLowerCase() === term,
	);

	const toggle = (code: string) => {
		setFieldValue(
			"geoCountries",
			selected.includes(code) ? selected.filter((c) => c !== code) : [...selected, code].sort(),
		);
	};

	return (
		<>
			<div className="mb-3">
				<label className="form-label" htmlFor="geoMode">
					<T id="geo-block" />
				</label>
				<Field as="select" id="geoMode" name="geoMode" className="form-select">
					{forHost && <option value="default">{intl.formatMessage({ id: "geo-block.default" })}</option>}
					<option value="off">{intl.formatMessage({ id: "geo-block.off" })}</option>
					<option value="allow">{intl.formatMessage({ id: "geo-block.allow" })}</option>
					<option value="block">{intl.formatMessage({ id: "geo-block.block" })}</option>
				</Field>
			</div>
			{(mode === "allow" || mode === "block") && (
				<>
					{mode === "allow" && selected.length === 0 && (
						<div className="alert alert-warning" role="alert">
							<T id="geo-block.none-allowed" />
						</div>
					)}
					{selected.length > 0 && (
						<div className="d-flex flex-wrap gap-2 mb-3">
							{countries
								.filter(({ code }) => selected.includes(code))
								.map(({ code, name }) => (
									<button
										key={code}
										type="button"
										className="btn btn-sm"
										aria-label={`${intl.formatMessage({ id: "geo-block.remove" })}: ${name}`}
										onClick={() => toggle(code)}
									>
										<Flag countryCode={code} className="me-1" />
										{name}
										<IconX size={14} className="ms-1" />
									</button>
								))}
							<button
								type="button"
								className="btn btn-sm btn-ghost-danger"
								onClick={() => setFieldValue("geoCountries", [])}
							>
								<T id="geo-block.clear" />
							</button>
						</div>
					)}
					<input
						type="search"
						className="form-control mb-2"
						autoComplete="off"
						placeholder={intl.formatMessage({ id: "geo-block.search" })}
						aria-label={intl.formatMessage({ id: "geo-block.search" })}
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						onKeyDown={(e) => {
							// Enter would save the whole form
							if (e.key === "Enter") e.preventDefault();
						}}
					/>
					<div className={`border rounded p-3 ${styles.list}`}>
						<div className="row g-2">
							{visible.map(({ code, name }) => (
								<div className="col-sm-6" key={code}>
									<label className="form-check mb-0">
										<input
											type="checkbox"
											className="form-check-input"
											checked={selected.includes(code)}
											onChange={() => toggle(code)}
										/>
										<span className="form-check-label">
											<Flag countryCode={code} className="me-2" />
											{name}
										</span>
									</label>
								</div>
							))}
							{visible.length === 0 && (
								<div className="col-12 text-secondary">
									<T id="geo-block.no-match" />
								</div>
							)}
						</div>
					</div>
					<div className="form-hint mt-2">
						<T id="geo-block.hint" />{" "}
						<a href="https://db-ip.com" target="_blank" rel="noreferrer">
							<T id="geo-block.credit" />
						</a>
					</div>
				</>
			)}
		</>
	);
}
