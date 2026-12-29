import { Field, Form, Formik } from "formik";
import { type ReactNode, useState } from "react";
import { Alert } from "react-bootstrap";
import { Button, GeoBlockFields, Loading } from "src/components";
import { useSetSetting, useSetting } from "src/hooks";
import { T } from "src/locale";
import { showObjectSuccess } from "src/notifications";

export default function Layout() {
	const { data, isLoading, error } = useSetting("geo-block");
	const { mutate: setSetting } = useSetSetting();
	const [errorMsg, setErrorMsg] = useState<ReactNode | null>(null);

	const onSubmit = (values: any, { setSubmitting }: any) => {
		setErrorMsg(null);
		setSetting(
			{
				id: "geo-block",
				value: values.geoMode,
				meta: { countries: values.geoCountries, enforce: values.enforce },
			},
			{
				onError: (err: any) => setErrorMsg(<T id={err.message} />),
				onSuccess: () => showObjectSuccess("setting", "saved"),
				onSettled: () => setSubmitting(false),
			},
		);
	};

	return (
		<div className="card mt-4">
			<div className="card-status-top bg-teal" />
			<div className="card-header">
				<h2 className="mt-1 mb-0">
					<T id="geo-block.universal" />
				</h2>
			</div>
			{isLoading && (
				<div className="card-body">
					<Loading noLogo />
				</div>
			)}
			{error && (
				<div className="card-body">
					<Alert variant="danger" show>
						{error.message}
					</Alert>
				</div>
			)}
			{data && (
				<Formik
					initialValues={{
						geoMode: data.value,
						geoCountries: data.meta?.countries || [],
						enforce: data.meta?.enforce || false,
					}}
					onSubmit={onSubmit}
				>
					{({ values, isSubmitting }) => (
						<Form>
							<div className="card-body">
								<Alert variant="danger" show={!!errorMsg} onClose={() => setErrorMsg(null)} dismissible>
									{errorMsg}
								</Alert>
								<p className="text-secondary">
									<T id="geo-block.universal.hint" />
								</p>
								<GeoBlockFields />
								{values.geoMode !== "off" && (
									<label className="form-check form-switch mt-4" htmlFor="enforce">
										<Field
											type="checkbox"
											id="enforce"
											name="enforce"
											className="form-check-input"
										/>
										<span className="form-check-label">
											<T id="geo-block.enforce" />
										</span>
									</label>
								)}
							</div>
							<div className="card-footer bg-transparent">
								<div className="btn-list justify-content-end">
									<Button
										type="submit"
										actionType="primary"
										className="ms-auto bg-teal"
										isLoading={isSubmitting}
										disabled={isSubmitting}
									>
										<T id="save" />
									</Button>
								</div>
							</div>
						</Form>
					)}
				</Formik>
			)}
		</div>
	);
}
