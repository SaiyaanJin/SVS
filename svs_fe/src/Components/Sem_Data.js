import React, { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import moment from "moment";
import { useLocation } from "react-router-dom";
import { Button } from "primereact/button";
import { Toast } from "primereact/toast";
import { Calendar } from "primereact/calendar";
import { MultiSelect } from "primereact/multiselect";
import { InputNumber } from "primereact/inputnumber";
import { Chart } from "primereact/chart";
import { BlockUI } from "primereact/blockui";
import { Tag } from "primereact/tag";
import zoomPlugin from "chartjs-plugin-zoom";
import { Chart as ChartJS, registerables } from "chart.js";
import "primereact/resources/primereact.min.css";
import "primeflex/primeflex.css";
import "primeicons/primeicons.css";

import PageHeader, { EmptyState, Field, Loader, Panel } from "../ui/PageHeader";
import { lineChartOptions, seriesStyle } from "../ui/chartTheme";
import { withToken } from "../ui/nav";

ChartJS.register(...registerables, zoomPlugin);

// Render only the visible rows of the long meter list
const VIRTUAL_SCROLL = { itemSize: 40 };

function Sem_Data(params) {
	const token = new URLSearchParams(useLocation().search).get("token");
	const toast = useRef();
	const [start_date, setstart_date] = useState();
	const [end_date, setend_date] = useState();
	const [meter_number, setmeter_number] = useState();
	const [selected_meter_number, setselected_meter_number] = useState();
	const [time, settime] = useState(15);
	const [date_range, setdate_range] = useState();
	const [graphenable, setgraphenable] = useState(true);
	const [uploadenable, setuploadenable] = useState(true);
	const [folder_files, setfolder_files] = useState(false);
	const [chartData, setChartData] = useState({});
	const [chartOptions, setChartOptions] = useState({});
	const [blocked, setBlocked] = useState(false);
	const [loading_show, setloading_show] = useState(false);

	// Plain string list for the dropdown, sorted once per fetch
	const meterOptions = useMemo(
		() =>
			Array.isArray(meter_number)
				? [...meter_number].sort((a, b) => String(a).localeCompare(String(b)))
				: [],
		[meter_number]
	);

	useEffect(() => {
		if (date_range && date_range[1]) {
			const qs = (folder) =>
				"/meter_names?startDate=" +
				moment(date_range[0]).format("YYYY-MM-DD") +
				"&endDate=" +
				moment(date_range[1]).format("YYYY-MM-DD") +
				"&time=" +
				time +
				"&folder=" +
				folder;
			axios
				.post(qs("no"), {})
				.then((response) => {
					setmeter_number(response.data);
					setfolder_files(false);
					setuploadenable(true);
					if (response.data.length === 0) {
						axios
							.post(qs("yes"), {})
							.then((response) => {
								if (response.data[0] === "Please Upoad") {
									alert("Data not found anywhere, Please Upload");
									setuploadenable(false);
								} else {
									setmeter_number(response.data);
									setfolder_files(true);
								}
							})
							.catch((error) => {});
					}
				})
				.catch((error) => {});

			setend_date(date_range[1]);
			setstart_date(date_range[0]);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [date_range]);

	const stopLoading = () => {
		setloading_show(false);
		setBlocked(false);
	};

	const getmeterdata = () => {
		if (!(start_date && end_date && selected_meter_number)) {
			toast.current.show({
				severity: "warn",
				summary: "Missing selection",
				detail: "Please select a date range and at least one meter",
				life: 3000,
			});
			stopLoading();
			return;
		}
		axios
			.post(
				"/GetMeterData?startDate=" +
					moment(start_date).format("YYYY-MM-DD") +
					"&endDate=" +
					moment(end_date).format("YYYY-MM-DD") +
					"&meter=" +
					selected_meter_number +
					"&time=" +
					time +
					"&folder=" +
					(folder_files ? "yes" : "no"),
				{}
			)
			.then((response) => {
				setgraphenable(false);
				if (response.data.length > 1) {
					const datasets = [];
					for (let z = 1; z < response.data.length; z++) {
						datasets.push({
							label:
								"SEM " +
								response.data[z]["meterNO"] +
								": " +
								response.data[z]["meterID"],
							data: response.data[z]["data"],
							yAxisID: "y",
							...seriesStyle(z - 1),
						});
					}
					setChartData({ labels: response.data[0], datasets });
					setChartOptions(
						lineChartOptions({ xTitle: "Date / Time", yTitle: "Meter value (MW)" })
					);
				}
				stopLoading();
			})
			.catch(() => {
				stopLoading();
				toast.current.show({
					severity: "error",
					summary: "Error",
					detail: "Could not fetch meter data",
					life: 3000,
				});
			});
	};

	return (
		<>
			<Loader show={loading_show} label="Fetching meter data…" />
			<BlockUI blocked={blocked} fullScreen />
			<Toast ref={toast} />

			<PageHeader
				tone="green"
				icon="pi pi-calculator"
				title="Meter Data"
				subtitle="Special Energy Meter (SEM) readings — compare up to 5 meters over any interval."
				homeTo={withToken("/", token)}
			/>

			<Panel
				title="Query"
				icon="pi pi-filter"
				extra={
					meter_number && (
						<>
							<Tag
								rounded
								severity={folder_files ? "warning" : "success"}
								icon={folder_files ? "pi pi-folder" : "pi pi-database"}
								value={folder_files ? "Source: Folder files" : "Source: Database"}
							/>
							{!uploadenable && (
								<Tag rounded severity="danger" icon="pi pi-exclamation-triangle" value="Data not found — upload required" />
							)}
						</>
					)
				}
			>
				<div className="filter-bar">
					<Field label="Date range" icon="pi pi-calendar" htmlFor="sem-range">
						<Calendar
							inputId="sem-range"
							placeholder="Select date range"
							dateFormat="dd/mm/yy"
							value={date_range}
							onChange={(e) => setdate_range(e.value)}
							showIcon
							selectionMode="range"
							readOnlyInput
							hideOnRangeSelection
						/>
					</Field>

					<Field label="Interval (15 – 1440 min)" icon="pi pi-clock" htmlFor="sem-int">
						<InputNumber
							inputId="sem-int"
							size={7}
							min={15}
							max={1440}
							step={15}
							value={time}
							onValueChange={(e) => settime(e.value)}
							suffix=" min"
							showButtons
							buttonLayout="horizontal"
							decrementButtonClassName="p-button-secondary p-button-outlined"
							incrementButtonClassName="p-button-secondary p-button-outlined"
							incrementButtonIcon="pi pi-plus"
							decrementButtonIcon="pi pi-minus"
						/>
					</Field>

					<Field label="Meters (max 5)" icon="pi pi-gauge" grow>
						<MultiSelect
							filterPlaceholder="Search meter"
							showSelectAll
							showClear
							resetFilterOnHide
							maxSelectedLabels={5}
							selectionLimit={5}
							display="chip"
							placeholder={
								meter_number ? "Meter number (meter id)" : "Pick a date range first"
							}
							disabled={!meter_number}
							value={selected_meter_number}
							options={meterOptions}
							onChange={(e) => setselected_meter_number(e.value)}
							filter
							virtualScrollerOptions={VIRTUAL_SCROLL}
							scrollHeight="320px"
						/>
					</Field>

					<div className="filter-actions">
						<Button
							className="btn-gradient"
							label="Get Meter Data"
							icon="pi pi-chart-line"
							onClick={() => {
								setBlocked(true);
								setloading_show(true);
								getmeterdata();
							}}
						/>
					</div>
				</div>
			</Panel>

			<Panel
				title="SEM / Meter Graph"
				icon="pi pi-chart-line"
				extra={
					!graphenable && (
						<span className="chart-hint">
							<i className="pi pi-search-plus" /> Scroll to zoom · drag to pan ·
							click legend to toggle
						</span>
					)
				}
			>
				{graphenable ? (
					<EmptyState
						icon="pi pi-calculator"
						title="No graph yet"
						text="Choose a date range, interval and meters above, then click “Get Meter Data”."
					/>
				) : (
					<div className="chart-box">
						<Chart type="line" data={chartData} options={chartOptions} />
					</div>
				)}
			</Panel>
		</>
	);
}
export default Sem_Data;
