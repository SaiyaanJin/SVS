import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import moment from "moment";
import { useLocation } from "react-router-dom";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { MultiSelect } from "primereact/multiselect";
import { InputNumber } from "primereact/inputnumber";
import { Chart } from "primereact/chart";
import { BlockUI } from "primereact/blockui";
import zoomPlugin from "chartjs-plugin-zoom";
import { Chart as ChartJS, registerables } from "chart.js";
import "primereact/resources/primereact.min.css";
import "primeflex/primeflex.css";
import "primeicons/primeicons.css";

import PageHeader, { EmptyState, Field, Loader, Panel } from "../ui/PageHeader";
import { lineChartOptions, seriesStyle } from "../ui/chartTheme";
import { withToken } from "../ui/nav";

ChartJS.register(...registerables, zoomPlugin);

// Render only the visible rows of the long station list
const VIRTUAL_SCROLL = { itemSize: 40 };

function Scada_Data(params) {
	const token = new URLSearchParams(useLocation().search).get("token");
	const [start_date, setStart_Date] = useState();
	const [end_date, setEnd_Date] = useState();
	const [upload_visible, setupload_visible] = useState(false);
	const [scada_states, setscada_states] = useState();
	const [Selected_scada_states, setSelected_scada_states] = useState();
	const [date_range, setdate_range] = useState();
	const [minutes, setminutes] = useState(15);
	const [graphenable, setgraphenable] = useState(true);
	const [chartData, setChartData] = useState({});
	const [chartOptions, setChartOptions] = useState({});
	const [blocked, setBlocked] = useState(false);
	const [loading_show, setloading_show] = useState(false);

	// Sorted once per fetch; the list can hold ~800 stations
	const scadaOptions = useMemo(
		() => (scada_states ? [...scada_states].sort((a, b) => a.localeCompare(b)) : []),
		[scada_states]
	);

	useEffect(() => {
		if (date_range && date_range[1]) {
			axios
				.post(
					"/getScadaCode?startDate=" +
						moment(date_range[0]).format("YYYY-MM-DD") +
						"&endDate=" +
						moment(date_range[1]).format("YYYY-MM-DD"),
					{}
				)
				.then((response) => {
					setscada_states(response.data);
					if (response.data.length === 0) {
						alert("Data not found, Please Upload");
						setupload_visible(true);
					} else {
						setupload_visible(false);
					}
				})
				.catch((error) => {});

			setEnd_Date(date_range[1]);
			setStart_Date(date_range[0]);
		}
	}, [date_range]);

	const stopLoading = () => {
		setloading_show(false);
		setBlocked(false);
	};

	const uploaddata = () => {
		if (start_date && end_date) {
			axios
				.post(
					"/upload?startDate=" +
						moment(start_date).format("YYYY-MM-DD") +
						"&endDate=" +
						moment(end_date).format("YYYY-MM-DD")
				)
				.then((response) => {
					if (response.data === "Done") {
						alert(
							response.data +
								" Scada data inserted for " +
								moment(start_date).format("DD-MM-YYYY") +
								" to " +
								moment(end_date).format("DD-MM-YYYY")
						);
					} else {
						alert("File Insert Problem for: " + response.data);
					}
					stopLoading();
				})
				.catch((error) => stopLoading());
		} else {
			alert("Select Valid Date");
			stopLoading();
		}
	};

	const getSCADAdata = () => {
		if (start_date && end_date && Selected_scada_states) {
			axios
				.post(
					"/getScadaData?startDate=" +
						moment(start_date).format("YYYY-MM-DD") +
						"&endDate=" +
						moment(end_date).format("YYYY-MM-DD") +
						"&time=" +
						minutes +
						"&code=" +
						Selected_scada_states,
					{}
				)
				.then((response) => {
					if (response.data.length > 1) {
						const datasets = [];
						for (let z = 1; z < response.data.length; z++) {
							datasets.push({
								label:
									"SCADA " +
									response.data[z]["Code"] +
									": " +
									response.data[z]["Name"],
								data: response.data[z]["Data"],
								yAxisID: "y",
								...seriesStyle(z - 1),
							});
						}
						setChartData({ labels: response.data[0], datasets });
						setChartOptions(
							lineChartOptions({ xTitle: "Date / Time", yTitle: "SCADA value (MW)" })
						);
					}
					stopLoading();
				})
				.catch((error) => stopLoading());

			setgraphenable(false);
		} else {
			alert("Please select a date range and at least one station");
			stopLoading();
		}
	};

	return (
		<>
			<Loader show={loading_show} label="Fetching SCADA data…" />
			<BlockUI blocked={blocked} fullScreen />

			<PageHeader
				tone="orange"
				icon="pi pi-bolt"
				title="SCADA Data"
				subtitle="Select a date range and up to 5 stations to plot SCADA telemetry."
				homeTo={withToken("/", token)}
			/>

			<Panel title="Query" icon="pi pi-filter">
				<div className="filter-bar">
					<Field label="Date range" icon="pi pi-calendar" htmlFor="scada-range">
						<Calendar
							inputId="scada-range"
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

					<Field label="Interval (15 – 1440 min)" icon="pi pi-clock" htmlFor="scada-int">
						<InputNumber
							inputId="scada-int"
							size={7}
							min={15}
							max={1440}
							step={15}
							value={minutes}
							onValueChange={(e) => setminutes(e.value)}
							suffix=" min"
							showButtons
							buttonLayout="horizontal"
							decrementButtonClassName="p-button-secondary p-button-outlined"
							incrementButtonClassName="p-button-secondary p-button-outlined"
							incrementButtonIcon="pi pi-plus"
							decrementButtonIcon="pi pi-minus"
						/>
					</Field>

					<Field label="Stations (max 5)" icon="pi pi-sitemap" grow>
						<MultiSelect
							filterPlaceholder="Search SCADA station"
							showSelectAll
							showClear
							resetFilterOnHide
							maxSelectedLabels={5}
							selectionLimit={5}
							display="chip"
							placeholder={
								scada_states ? "Select SCADA station(s)" : "Pick a date range first"
							}
							disabled={!scada_states}
							value={Selected_scada_states}
							options={scadaOptions}
							onChange={(e) => setSelected_scada_states(e.value)}
							filter
							virtualScrollerOptions={VIRTUAL_SCROLL}
							scrollHeight="320px"
						/>
					</Field>

					<div className="filter-actions">
						{upload_visible && (
							<Button
								severity="success"
								outlined
								icon="pi pi-upload"
								label="Upload"
								tooltip="Upload SCADA files for this range"
								tooltipOptions={{ position: "top" }}
								onClick={() => {
									setBlocked(true);
									setloading_show(true);
									uploaddata();
								}}
							/>
						)}
						<Button
							className="btn-gradient"
							icon="pi pi-chart-line"
							label="Get SCADA Data"
							onClick={() => {
								setBlocked(true);
								setloading_show(true);
								getSCADAdata();
							}}
						/>
					</div>
				</div>
			</Panel>

			<Panel
				title="SCADA Graph"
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
						icon="pi pi-bolt"
						title="No graph yet"
						text="Choose a date range, interval and stations above, then click “Get SCADA Data”."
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
export default Scada_Data;
