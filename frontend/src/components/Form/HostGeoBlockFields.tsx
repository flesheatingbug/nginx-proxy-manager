import { useFormikContext } from "formik";
import { useSetting } from "src/hooks";
import { T } from "src/locale";
import { GeoBlockFields, useCountries } from "./GeoBlockFields";

interface Props {
	canViewUniversal: boolean; // only admins can read settings
}
export function HostGeoBlockFields({ canViewUniversal }: Props) {
	const { data: universal } = useSetting("geo-block", { enabled: canViewUniversal });
	const { values } = useFormikContext<any>();
	const countries = useCountries();

	const mode = universal?.value || "off";
	const enforced = mode !== "off" && universal?.meta?.enforce;
	const ticked: string[] = universal?.meta?.countries || [];
	const names = countries.filter(({ code }) => ticked.includes(code)).map(({ name }) => name);

	return (
		<>
			{enforced && values.geoMode !== "default" && (
				<div className="alert alert-warning" role="alert">
					<T id="geo-block.enforced" />
				</div>
			)}
			<GeoBlockFields forHost />
			{universal && (enforced || values.geoMode === "default") && (
				<div className="text-secondary mt-3">
					<T id="geo-block.universal.current" />: <T id={`geo-block.${mode}`} />
					{mode !== "off" && names.length > 0 && ` (${names.join(", ")})`}
				</div>
			)}
		</>
	);
}
