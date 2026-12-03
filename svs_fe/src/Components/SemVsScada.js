import React, { useEffect, useState, useRef } from "react";
import axios from "axios";
import { Button } from "primereact/button";
import { Toast } from "primereact/toast";
import { Dialog } from "primereact/dialog";
import moment from "moment";
import { Calendar } from "primereact/calendar";
import { InputNumber } from "primereact/inputnumber";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Chart } from "primereact/chart";
import { Chart as ChartJS, registerables } from "chart.js";
import { useLocation, useNavigate } from "react-router-dom";
import { FilterMatchMode, FilterOperator } from "primereact/api";
import { InputText } from "primereact/inputtext";
import { Skeleton } from "primereact/skeleton";
import "primeflex/primeflex.css";
import "primereact/resources/primereact.min.css"; //core css
import "primeicons/primeicons.css"; //icons
import PageHeader, { EmptyState, Field, Loader, Panel } from "../ui/PageHeader";
import { REVEAL_ANIMATION } from "../ui/chartTheme";
import { InputSwitch } from "primereact/inputswitch";
import { BlockUI } from "primereact/blockui";
import zoomPlugin from "chartjs-plugin-zoom";
import { SplitButton } from "primereact/splitbutton";

// Flip the sign of a series, leaving gaps (null / empty) untouched
const negate = (arr) =>
	Array.isArray(arr)
		? arr.map((v) => (v === null || v === undefined || v === "" ? v : -v))
		: arr;

const FEEDER_FILTERS = [
	["All", "All"],
	["BH", "Bihar"],
	["DV", "DVC"],
	["GR", "Odisha"],
	["JH", "Jharkhand"],
	["PG_ER1", "PG ER1"],
	["PG_ER2", "PG ER2"],
	["WB", "West Bengal"],
	["SI", "Sikkim"],
	["PG_odisha_project", "PG Odisha Project"],
	["NTPC_ODISHA", "NTPC Odisha"],
	["NTPC_ER_1", "NTPC ER 1"],
	["MIS_CALC_TO", "MIS CALC TO"],
];

function SemVsScada(params) {
	const items = Array.from({ length: 14 }, (v, i) => i);
	const toast = useRef();
	const navigate = useNavigate();
	const token = new URLSearchParams(useLocation().search).get("token");
	const dt = useRef(null);
	const [offset, setoffset] = useState(20);
	const [date_range, setdate_range] = useState();
	const [start_date, setStart_Date] = useState();
	const [end_date, setEnd_Date] = useState();
	const [graph_header, setgraph_header] = useState("");
	const [table_header, settable_header] = useState("");
	const minutes = 15;
	const [invert, setinvert] = useState(false);
	const [show_table, setshow_table] = useState(true);
	const [folder_files, setfolder_files] = useState(false);
	const [chartData1, setChartData1] = useState({});
	const [chartOptions1, setChartOptions1] = useState({});
	const [svs_report, setsvs_report] = useState([]);
	const [error_names, seterror_names] = useState([]);
	const [svs_report_copy, setsvs_report_copy] = useState();
	const [to_end_graph, setto_end_graph] = useState(true);
	const [far_end_graph, setfar_end_graph] = useState(true);
	const [show_Skeleton, setshow_Skeleton] = useState(false);
	const [globalFilterValue, setGlobalFilterValue] = useState("");
	const [rowgraph, setrowgraph] = useState(false);
	const [To_table_val, setTo_table_val] = useState();
	const [Far_table_val, setFar_table_val] = useState();
	const [original_data, setoriginal_data] = useState();
	const [FeederFrom, setFeederFrom] = useState("All");
	const [blocked, setBlocked] = useState(false);
	const [loading_show, setloading_show] = useState(false);
	const [selectedrows, setselectedrows] = useState([]);
	const [maxDate, setMaxDate] = useState(null);
	const graphRef = useRef(null);

	// Flip the invertable series of the open graph in place, so the plot
	// updates immediately (with a smooth transition) and keeps its zoom/pan.
	// chartData1 is the same object the live chart uses, so the Excel export
	// also gets the inverted values.
	const toggleInvert = (value) => {
		setinvert(value);
		const datasets = chartData1?.datasets || [];
		let changed = false;
		datasets.forEach((ds) => {
			if (!ds.invertable || !Array.isArray(ds.data)) return;
			ds.data = negate(ds.data);
			changed = true;
		});
		if (changed) graphRef.current?.getChart?.()?.update();
	};
	// [Monday, Sunday] of the newest full week that has both SEM and SCADA data in the DB
	const [latestWeek, setLatestWeek] = useState(null);

	useEffect(() => {
		let alive = true;
		axios
			.post("/dashboard")
			.then(({ data }) => {
				const meterRaw = data?.[0]?.meter_date?.[0]?.date;
				const scadaRaw = data?.[0]?.scada_db_date?.[0]?.Date;
				if (!alive || !meterRaw || !scadaRaw) return;
				// Dates come back as midnight GMT; read the calendar day in UTC
				const meter = moment.utc(meterRaw).startOf("day");
				const scada = moment.utc(scadaRaw).startOf("day");
				const last = moment.min(meter, scada);
				const sunday = last.clone().subtract(last.day(), "days"); // day() 0 = Sunday
				const monday = sunday.clone().subtract(6, "days");
				const toLocal = (m, endOfDay) =>
					endOfDay
						? new Date(m.year(), m.month(), m.date(), 23, 59, 59, 999)
						: new Date(m.year(), m.month(), m.date());
				setLatestWeek([toLocal(monday), toLocal(sunday, true)]);
			})
			.catch(() => {});
		return () => {
			alive = false;
		};
	}, []);

	// Allow picking up to the latest week that actually has data, even if it is newer
	// than the default "Sunday before last" limit
	const calendarMax =
		latestWeek && (!maxDate || latestWeek[1] > maxDate) ? latestWeek[1] : maxDate;

	const selectLatestWeek = () => {
		if (!latestWeek) return;
		const start = new Date(latestWeek[0]);
		const end = new Date(latestWeek[1]);
		end.setHours(0, 0, 0, 0);
		setdate_range([start, end]);
	};

	const isLatestWeekSelected =
		latestWeek &&
		date_range &&
		date_range[1] &&
		moment(date_range[0]).isSame(latestWeek[0], "day") &&
		moment(date_range[1]).isSame(latestWeek[1], "day");
	ChartJS.register(...registerables, zoomPlugin);

	const baseURL = process.env.REACT_APP_API_BASE_URL;

	const file_buttons = [
		{
			label: "All PDF Plots",
			icon: "pi pi-file-pdf",
			command: () => {
				window.location.href =
					`${baseURL}/graph_pdf?startDate=` +
					moment(start_date).format("DD-MM-YYYY") +
					"&endDate=" +
					moment(end_date).format("DD-MM-YYYY");
			},
			style: { color: "red" },
		},
		{
			label: "Error List",
			icon: "pi pi-ban",
			command: () => {
				window.location.href =
					`${baseURL}/GetErrorExcel?startDate=` +
					moment(start_date).format("DD-MM-YYYY") +
					"&endDate=" +
					moment(end_date).format("DD-MM-YYYY");
			},
			style: { color: "red" },
		},
		{
			label: "All Data(.xlsx)",
			icon: "pi pi-file-excel",
			command: () => {
				window.location.href =
					`${baseURL}/GetSvSExcel?startDate=` +
					moment(start_date).format("DD-MM-YYYY") +
					"&endDate=" +
					moment(end_date).format("DD-MM-YYYY");
			},
		},
	];

	const zoomOptions = {
		zoom: {
			wheel: {
				enabled: true,
			},
			pinch: {
				enabled: true,
			},
			mode: "xy",
		},
		pan: {
			enabled: true,
			mode: "xy",
		},
	};
	// </block>

	const [filters, setFilters] = useState({
		global: { value: null, matchMode: FilterMatchMode.CONTAINS },
		Feeder_Name: { value: null, matchMode: FilterMatchMode.CONTAINS },
		to_end_avg_val: {
			operator: FilterOperator.OR,
			constraints: [
				{
					value: 0,
					matchMode: FilterMatchMode.GREATER_THAN_OR_EQUAL_TO,
				},
			],
		},
		far_end_avg_val: {
			operator: FilterOperator.OR,
			constraints: [
				{
					value: 0,
					matchMode: FilterMatchMode.GREATER_THAN_OR_EQUAL_TO,
				},
			],
		},
		scada_avg: {
			operator: FilterOperator.OR,
			constraints: [
				{
					value: 0,
					matchMode: FilterMatchMode.GREATER_THAN_OR_EQUAL_TO,
				},
			],
		},
		sem_avg: {
			operator: FilterOperator.OR,
			constraints: [
				{
					value: 0,
					matchMode: FilterMatchMode.GREATER_THAN_OR_EQUAL_TO,
				},
			],
		},
		// far_end_max_val: { operator: FilterOperator.OR, constraints: [{ value: 0, matchMode: FilterMatchMode.EQUALS }] },
	});

	const bodyTemplate = () => {
		return <Skeleton></Skeleton>;
	};

	useEffect(() => {

		const today = new Date();
        const dayOfWeek = today.getDay()+7; // 0 for Sunday, 1 for Monday, ..., 6 for Saturday
        const diffToLastSunday = dayOfWeek === 0+7 ? 7+7 : dayOfWeek; // If today is Sunday, last Sunday was 7 days ago. Otherwise, it was `dayOfWeek` days ago.
        const lastSunday = new Date(today);
        lastSunday.setDate(today.getDate() - diffToLastSunday);
        lastSunday.setHours(23, 59, 59, 999); // Set to end of the day to include full Sunday

        setMaxDate(lastSunday);

		// Handle date range change and FeederFrom filter in a single effect
		const fetchMeterCheck = async (start, end) => {
			try {
				const response = await axios.post(
					`/meter_check?startDate=${start}&endDate=${end}`,
					{}
				);
				const status = response.data[0];
				if (status === "Database") setfolder_files(false);
				else if (status === "Folder") setfolder_files(true);
				else if (status === "Some") {
					setfolder_files(false);
					alert("Meter Data for some dates not found:" + status);
				} else if (status === "Nowhere") {
					reject("Data not found");
					if (
						window.confirm(
							"Data not found anywhere, Please Upload in Meter Data tab"
						)
					) {
						navigate(token ? `/Sem_Data?token=${token}` : "/Sem_Data");
					}
				}
			} catch (err) {
				// Optionally handle error
			}
		};

		if (date_range && date_range[1]) {
			const start = moment(date_range[0]).format("YYYY-MM-DD");
			const end = moment(date_range[1]).format("YYYY-MM-DD");
			setStart_Date(date_range[0]);
			setEnd_Date(date_range[1]);
			fetchMeterCheck(start, end);
		}

		// Filter svs_report_copy by FeederFrom
		if (svs_report_copy) {
			if (FeederFrom === "All") {
				setsvs_report(svs_report_copy);
			} else {
				const temp_data = svs_report_copy.filter(
					(item) =>
						item["Feeder_From"] === FeederFrom ||
						item["To_Feeder"] === FeederFrom
				);
				setsvs_report(temp_data);
			}
		}
		// eslint-disable-next-line
	}, [date_range, svs_report_copy, FeederFrom, navigate]);

	const getSEMvsSCADAreport = () => {
		if (start_date && end_date) {
			setshow_table(true);
			setshow_Skeleton(true);
			if (!folder_files) {
				axios
					.post(
						"/SEMvsSCADAreport?startDate=" +
							moment(start_date).format("YYYY-MM-DD") +
							"&endDate=" +
							moment(end_date).format("YYYY-MM-DD") +
							"&time=" +
							minutes +
							"&folder=no" +
							"&offset=" +
							offset,
						{}
					)
					.then((response) => {
						seterror_names(response.data[1]);
						setoriginal_data(response.data[0]);
						setsvs_report(response.data[0].Data);
						setsvs_report_copy(response.data[0].Data);

						if (response.data) {
							setshow_table(false);
							setshow_Skeleton(false);
							setBlocked(false);
							setloading_show(false);
						}
					});
			} else {
				axios
					.post(
						"/SEMvsSCADAreport?startDate=" +
							moment(start_date).format("YYYY-MM-DD") +
							"&endDate=" +
							moment(end_date).format("YYYY-MM-DD") +
							"&time=" +
							minutes +
							"&folder=yes" +
							"&offset=" +
							offset,
						{}
					)
					.then((response) => {
						seterror_names(response.data[1]);
						setoriginal_data(response.data[0]);
						setsvs_report(response.data[0].Data);
						setsvs_report_copy(response.data[0].Data);

						if (response.data) {
							setshow_table(false);
							setshow_Skeleton(false);
							showSuccess("Data Fetched");
							setBlocked(false);
							setloading_show(false);
						}
					});
			}
		}

		setBlocked(false);
		setloading_show(false);
	};
	// console.log(original_data);
	const showSuccess = (v) => {
		toast.current.show({
			severity: "success",
			summary: v,
			detail: v + " SuccessFully",
			life: 3000,
		});
	};

	const reject = (v) => {
		toast.current.show({
			severity: "error",
			summary: "Error",
			detail: v,
			life: 3000,
		});
	};

	const exportCSV = (selectionOnly) => {
		dt.current.exportCSV({ selectionOnly });
	};

	const onGlobalFilterChange = (e) => {
		const value = e.target.value;
		let _filters = { ...filters };

		_filters["global"].value = value;

		setFilters(_filters);
		setGlobalFilterValue(value);
	};

	const header = (
		<div className="table-toolbar">
			<span className="search-input">
				<i className="pi pi-search" />
				<InputText
					value={globalFilterValue}
					onChange={onGlobalFilterChange}
					placeholder="Search anything in the report…"
				/>
			</span>
			<div className="flex flex-wrap gap-2 align-items-center">
				{selectedrows.length > 0 && (
					<span className="chart-hint">
						<i className="pi pi-check-square" /> {selectedrows.length} selected ·
						click a % value to plot
					</span>
				)}
				<Button
					disabled={show_Skeleton}
					size="small"
					outlined
					label="Report (.csv)"
					icon="pi pi-file-excel"
					onClick={() => exportCSV(false)}
				/>
				<SplitButton
					size="small"
					label="Download Letters (.zip)"
					icon="pi pi-download"
					onClick={() => {
						window.location.href =
							`${baseURL}/letters_zip?startDate=` +
							moment(start_date).format("DD-MM-YYYY") +
							"&endDate=" +
							moment(end_date).format("DD-MM-YYYY");
					}}
					model={file_buttons}
					className="btn-split"
				/>
			</div>
		</div>
	);

	const rendergraphfarend = (e) => {
		if (selectedrows.length === 1) {
			var to_end_scada = "";
			var to_end_meter = "";
			if (invert) {
				to_end_scada = negate(selectedrows[0].Scada_To_End_data);
				to_end_meter = negate(selectedrows[0].Meter_To_End_data);
			} else {
				to_end_scada = selectedrows[0].Scada_To_End_data;
				to_end_meter = selectedrows[0].Meter_To_End_data;
			}

			return (
				<>
					<Button
						onClick={() => {
							setgraph_header("To End vs Far End Graph");
							settable_header("To End vs Far End Table");
							setrowgraph(true);
							setfar_end_graph(false);
							setto_end_graph(true);
							// setgraph_header("Far");
							var Far_table_val1 = [];
							var far_name = selectedrows[0].Feeder_Name.split("_");

							if (far_name.length === 4) {
								far_name =
									far_name[0] +
									"_" +
									far_name[2] +
									"_" +
									far_name[1] +
									"_" +
									far_name[3];
							} else if (far_name.length === 3) {
								far_name = far_name[0] + "_" + far_name[2] + "_" + far_name[1];
							} else {
								far_name = selectedrows[0].Feeder_Name;
							}

							Far_table_val1.push({
								Feeder_Name: "To End Data: " + selectedrows[0].Feeder_Name,
								SCADA_Key: selectedrows[0].Key_To_End,
								SEM_Key: selectedrows[0].Meter_To_End,
								SCADA_vs_SCADA: selectedrows[0].scada_avg + " %",
								SEM_vs_SEM: selectedrows[0].sem_avg + " %",
								To_End_Error: selectedrows[0].to_end_avg_val + " %",
								Far_End_Error: selectedrows[0].far_end_avg_val + " %",
							});

							Far_table_val1.push({
								Feeder_Name: "Far End Data: " + far_name,
								SCADA_Key: selectedrows[0].Key_Far_End,
								SEM_Key: selectedrows[0].Meter_Far_End,
								SCADA_vs_SCADA: selectedrows[0].scada_avg + " %",
								SEM_vs_SEM: selectedrows[0].sem_avg + " %",
								To_End_Error: selectedrows[0].to_end_avg_val + " %",
								Far_End_Error: selectedrows[0].far_end_avg_val + " %",
							});

							setFar_table_val(Far_table_val1);

							const documentStyle = getComputedStyle(document.documentElement);
							const textColor = documentStyle.getPropertyValue("--text-color");
							const textColorSecondary = documentStyle.getPropertyValue(
								"--text-color-secondary"
							);
							const surfaceBorder =
								documentStyle.getPropertyValue("--surface-border");
							const data = {
								labels: original_data.Date_Time,
								datasets: [
									{
										label:
											"SEM vs SCADA plot of " +
											selectedrows[0].Feeder_Name +
											" To End (" +
											selectedrows[0].Meter_To_End +
											" vs " +
											selectedrows[0].Key_To_End +
											")",
										data: selectedrows[0].to_end_percent,
										fill: false,
										borderColor: documentStyle.getPropertyValue("--yellow-200"),
										tension: 0.4,
										yAxisID: "y1",
										hidden: true,
									},
									{
										label:
											"SCADA plot of " +
											selectedrows[0].Feeder_Name +
											" To End (" +
											selectedrows[0].Key_To_End +
											")",
										data: to_end_scada,
										invertable: true, // flipped live by the "Invert" switch
										fill: false,
										borderColor: documentStyle.getPropertyValue("--blue-500"),
										tension: 0.4,
										yAxisID: "y",
									},

									{
										label:
											"SEM plot of " +
											selectedrows[0].Feeder_Name +
											" To End (" +
											selectedrows[0].Meter_To_End +
											")",
										data: to_end_meter,
										invertable: true, // flipped live by the "Invert" switch
										fill: false,
										borderColor: documentStyle.getPropertyValue("--pink-500"),
										tension: 0.4,
										yAxisID: "y",
									},
									{
										label:
											"SEM vs SCADA plot of " +
											far_name +
											" Far End (" +
											selectedrows[0].Meter_Far_End +
											" vs " +
											selectedrows[0].Key_Far_End +
											")",
										data: selectedrows[0].far_end_percent,
										fill: false,
										borderColor: documentStyle.getPropertyValue("--green-200"),
										tension: 0.4,
										yAxisID: "y1",
										hidden: true,
									},
									{
										label:
											"SCADA plot of " +
											far_name +
											" Far End (" +
											selectedrows[0].Key_Far_End +
											")",
										data: selectedrows[0].Scada_Far_End_data,
										fill: false,
										borderColor: documentStyle.getPropertyValue("--blue-400"),
										tension: 0.4,
										yAxisID: "y",
									},

									{
										label:
											"SEM plot of " +
											far_name +
											" Far End (" +
											selectedrows[0].Meter_Far_End +
											")",
										data: selectedrows[0].Meter_Far_End_data,
										fill: false,
										borderColor: documentStyle.getPropertyValue("--pink-400"),
										tension: 0.4,
										yAxisID: "y",
									},
								],
							};
							const options = {
								stacked: false,
								maintainAspectRatio: false,
								animation: REVEAL_ANIMATION,
								aspectRatio: 0.5,
								plugins: {
									zoom: zoomOptions,
									legend: {
										labels: {
											color: textColor,
										},
									},
								},
								scales: {
									x: {
										title: {
											display: true,
											text: "Date Time Block",
										},
										ticks: {
											color: textColorSecondary,
										},
										grid: {
											color: surfaceBorder,
										},
									},
									y: {
										title: {
											display: true,
											text: "SEM & SCADA (To & Far End) Data",
										},
										type: "linear",
										display: true,
										position: "left",
										ticks: {
											color: textColorSecondary,
										},
										grid: {
											color: surfaceBorder,
										},
									},
									y1: {
										title: {
											display: true,
											text: "SEM vs SCADA (To & Far End) Error %",
										},
										type: "linear",
										display: true,
										position: "right",
										ticks: {
											color: textColorSecondary,
										},
										grid: {
											drawOnChartArea: true,
											color: surfaceBorder,
										},
									},
								},
							};

							setChartData1(data);
							setChartOptions1(options);
						}}
						rounded
						text
						severity="danger"
						label={e["far_end_avg_val"] + " %"}
					/>
				</>
			);
		} else if (selectedrows.length > 1) {
			return (
				<>
					<Button
						onClick={() => {
							setgraph_header("Far End Graph comparison");
							settable_header("Far End comparison Table");
							setrowgraph(true);
							setfar_end_graph(false);
							setto_end_graph(true);
							// setgraph_header("Far");
							var Far_table_val1 = [];

							const documentStyle = getComputedStyle(document.documentElement);
							const textColor = documentStyle.getPropertyValue("--text-color");
							const textColorSecondary = documentStyle.getPropertyValue(
								"--text-color-secondary"
							);
							const surfaceBorder =
								documentStyle.getPropertyValue("--surface-border");

							const data = {
								labels: original_data.Date_Time,
							};

							var all_datasets = [];

							selectedrows.forEach((f) => {
								var far_name1 = f.Feeder_Name.split("_");

								if (far_name1.length === 4) {
									far_name1 =
										far_name1[0] +
										"_" +
										far_name1[2] +
										"_" +
										far_name1[1] +
										"_" +
										far_name1[3];
								} else if (far_name1.length === 3) {
									far_name1 =
										far_name1[0] + "_" + far_name1[2] + "_" + far_name1[1];
								} else {
									far_name1 = f.Feeder_Name;
								}
								Far_table_val1.push({
									Feeder_Name: "Far End: " + far_name1,
									SCADA_Key: f.Key_Far_End,
									SEM_Key: f.Meter_Far_End,
									SCADA_vs_SCADA: f.scada_avg + " %",
									SEM_vs_SEM: f.sem_avg + " %",
									To_End_Error: f.to_end_avg_val + " %",
									Far_End_Error: f.far_end_avg_val + " %",
								});

								all_datasets.push(
									{
										label:
											"SEM vs SCADA plot of " +
											far_name1 +
											" Far End (" +
											f.Meter_Far_End +
											" vs " +
											f.Key_Far_End +
											")",
										data: f.far_end_percent,
										fill: false,
										borderColor: documentStyle.getPropertyValue("--green-200"),
										tension: 0.4,
										yAxisID: "y1",
										hidden: true,
									},
									{
										label:
											"SCADA plot of " +
											far_name1 +
											" Far End (" +
											f.Key_Far_End +
											")",
										data: f.Scada_Far_End_data,
										fill: false,
										borderColor: documentStyle.getPropertyValue("--blue-500"),
										tension: 0.4,
										yAxisID: "y",
									},

									{
										label:
											"SEM plot of " +
											far_name1 +
											" Far End (" +
											f.Meter_Far_End +
											")",
										data: f.Meter_Far_End_data,
										fill: false,
										borderColor: documentStyle.getPropertyValue("--pink-500"),
										tension: 0.4,
										yAxisID: "y",
									}
								);
							});

							data["datasets"] = all_datasets;
							setFar_table_val(Far_table_val1);

							const options = {
								stacked: false,
								maintainAspectRatio: false,
								animation: REVEAL_ANIMATION,
								aspectRatio: 0.5,
								plugins: {
									zoom: zoomOptions,
									legend: {
										labels: {
											color: textColor,
										},
									},
								},
								scales: {
									x: {
										title: {
											display: true,
											text: "Date Time Block",
										},
										ticks: {
											color: textColorSecondary,
										},
										grid: {
											color: surfaceBorder,
										},
									},
									y: {
										title: {
											display: true,
											text: "SEM(To End) & SCADA(Far End) Data",
										},
										type: "linear",
										display: true,
										position: "left",
										ticks: {
											color: textColorSecondary,
										},
										grid: {
											color: surfaceBorder,
										},
									},
									y1: {
										title: {
											display: true,
											text: "SEM(To End) vs SCADA(Far End) Error %",
										},
										type: "linear",
										display: true,
										position: "right",
										ticks: {
											color: textColorSecondary,
										},
										grid: {
											drawOnChartArea: true,
											color: surfaceBorder,
										},
									},
								},
							};

							setChartData1(data);
							setChartOptions1(options);
						}}
						rounded
						text
						severity="danger"
						label={e["far_end_avg_val"] + " %"}
					/>
				</>
			);
		} else {
			return (
				<>
					<Button
						onClick={() => {
							setgraph_header("Far End Sem vs Scada Graph");
							settable_header("Far End Sem vs Scada Table");
							setrowgraph(true);
							setfar_end_graph(false);
							setto_end_graph(true);
							// setgraph_header("Far");
							var Far_table_val1 = [];

							var far_name2 = e.Feeder_Name.split("_");

							if (far_name2.length === 4) {
								far_name2 =
									far_name2[0] +
									"_" +
									far_name2[2] +
									"_" +
									far_name2[1] +
									"_" +
									far_name2[3];
							} else if (far_name2.length === 3) {
								far_name2 =
									far_name2[0] + "_" + far_name2[2] + "_" + far_name2[1];
							} else {
								far_name2 = e.Feeder_Name;
							}

							Far_table_val1.push({
								Feeder_Name: "Far End: " + far_name2,
								SCADA_Key: e.Key_Far_End,
								SEM_Key: e.Meter_Far_End,
								SCADA_vs_SCADA: e.scada_avg + " %",
								SEM_vs_SEM: e.sem_avg + " %",
								To_End_Error: e.to_end_avg_val + " %",
								Far_End_Error: e.far_end_avg_val + " %",
							});

							setFar_table_val(Far_table_val1);

							const documentStyle = getComputedStyle(document.documentElement);
							const textColor = documentStyle.getPropertyValue("--text-color");
							const textColorSecondary = documentStyle.getPropertyValue(
								"--text-color-secondary"
							);
							const surfaceBorder =
								documentStyle.getPropertyValue("--surface-border");
							const data = {
								labels: original_data.Date_Time,
								datasets: [
									{
										label:
											"SEM vs SCADA plot of " +
											far_name2 +
											" Far End (" +
											e.Meter_Far_End +
											" vs " +
											e.Key_Far_End +
											")",
										data: e.far_end_percent,
										fill: false,
										borderColor: documentStyle.getPropertyValue("--green-200"),
										tension: 0.4,
										yAxisID: "y1",
									},
									{
										label:
											"SCADA plot of " +
											far_name2 +
											" Far End (" +
											e.Key_Far_End +
											")",
										data: e.Scada_Far_End_data,
										fill: false,
										borderColor: documentStyle.getPropertyValue("--blue-500"),
										tension: 0.4,
										yAxisID: "y",
									},

									{
										label:
											"SEM plot of " +
											far_name2 +
											" Far End (" +
											e.Meter_Far_End +
											")",
										data: e.Meter_Far_End_data,
										fill: false,
										borderColor: documentStyle.getPropertyValue("--pink-500"),
										tension: 0.4,
										yAxisID: "y",
									},
								],
							};
							const options = {
								stacked: false,
								maintainAspectRatio: false,
								animation: REVEAL_ANIMATION,
								aspectRatio: 0.5,
								plugins: {
									zoom: zoomOptions,
									legend: {
										labels: {
											color: textColor,
										},
									},
								},
								scales: {
									x: {
										title: {
											display: true,
											text: "Date Time Block",
										},
										ticks: {
											color: textColorSecondary,
										},
										grid: {
											color: surfaceBorder,
										},
									},
									y: {
										title: {
											display: true,
											text: "SCADA(Far End) & SEM(Far End) Data",
										},
										type: "linear",
										display: true,
										position: "left",
										ticks: {
											color: textColorSecondary,
										},
										grid: {
											color: surfaceBorder,
										},
									},
									y1: {
										title: {
											display: true,
											text: "SCADA(Far End) vs SEM(Far End) Error %",
										},
										type: "linear",
										display: true,
										position: "right",
										ticks: {
											color: textColorSecondary,
										},
										grid: {
											drawOnChartArea: true,
											color: surfaceBorder,
										},
									},
								},
							};

							setChartData1(data);
							setChartOptions1(options);
						}}
						rounded
						text
						severity="danger"
						label={e["far_end_avg_val"] + " %"}
					/>
				</>
			);
		}
	};

	const rendergraphtoend = (e) => {
		if (selectedrows.length === 1) {
			var to_end_scada = "";
			var to_end_meter = "";

			if (invert) {
				to_end_scada = negate(selectedrows[0].Scada_To_End_data);
				to_end_meter = negate(selectedrows[0].Meter_To_End_data);
			} else {
				to_end_scada = selectedrows[0].Scada_To_End_data;
				to_end_meter = selectedrows[0].Meter_To_End_data;
			}

			return (
				<>
					<Button
						onClick={() => {
							setgraph_header("To End vs Far End Graph");
							settable_header("To End vs Far End Table");
							setrowgraph(true);
							setfar_end_graph(true);
							setto_end_graph(false);
							// setgraph_header("Far");
							var To_table_val1 = [];

							var far_name3 = selectedrows[0].Feeder_Name.split("_");

							if (far_name3.length === 4) {
								far_name3 =
									far_name3[0] +
									"_" +
									far_name3[2] +
									"_" +
									far_name3[1] +
									"_" +
									far_name3[3];
							} else if (far_name3.length === 3) {
								far_name3 =
									far_name3[0] + "_" + far_name3[2] + "_" + far_name3[1];
							} else {
								far_name3 = selectedrows[0].Feeder_Name;
							}
							// console.log(far_name3)

							To_table_val1.push({
								Feeder_Name: "To End: " + selectedrows[0].Feeder_Name,
								SCADA_Key: selectedrows[0].Key_To_End,
								SEM_Key: selectedrows[0].Meter_To_End,
								SCADA_vs_SCADA: selectedrows[0].scada_avg + " %",
								SEM_vs_SEM: selectedrows[0].sem_avg + " %",
								To_End_Error: selectedrows[0].to_end_avg_val + " %",
								Far_End_Error: selectedrows[0].far_end_avg_val + " %",
							});

							To_table_val1.push({
								Feeder_Name: "Far End: " + selectedrows[0].Feeder_Name,
								SCADA_Key: selectedrows[0].Key_To_End,
								SEM_Key: selectedrows[0].Meter_To_End,
								SCADA_vs_SCADA: selectedrows[0].scada_avg + " %",
								SEM_vs_SEM: selectedrows[0].sem_avg + " %",
								To_End_Error: selectedrows[0].to_end_avg_val + " %",
								Far_End_Error: selectedrows[0].far_end_avg_val + " %",
							});

							setTo_table_val(To_table_val1);

							const documentStyle = getComputedStyle(document.documentElement);
							const textColor = documentStyle.getPropertyValue("--text-color");
							const textColorSecondary = documentStyle.getPropertyValue(
								"--text-color-secondary"
							);
							const surfaceBorder =
								documentStyle.getPropertyValue("--surface-border");
							const data = {
								labels: original_data.Date_Time,
								datasets: [
									{
										label:
											"SEM vs SCADA plot of " +
											selectedrows[0].Feeder_Name +
											" To End (" +
											selectedrows[0].Meter_To_End +
											" vs " +
											selectedrows[0].Key_To_End +
											")",
										data: selectedrows[0].to_end_percent,
										fill: false,
										borderColor: documentStyle.getPropertyValue("--yellow-200"),
										tension: 0.4,
										yAxisID: "y1",
										hidden: true,
									},
									{
										label:
											"SCADA plot of " +
											selectedrows[0].Feeder_Name +
											" To End (" +
											selectedrows[0].Key_To_End +
											")",
										data: to_end_scada,
										invertable: true, // flipped live by the "Invert" switch
										fill: false,
										borderColor: documentStyle.getPropertyValue("--blue-500"),
										tension: 0.4,
										yAxisID: "y",
									},

									{
										label:
											"SEM plot of " +
											selectedrows[0].Feeder_Name +
											" To End (" +
											selectedrows[0].Meter_To_End +
											")",
										data: to_end_meter,
										invertable: true, // flipped live by the "Invert" switch
										fill: false,
										borderColor: documentStyle.getPropertyValue("--pink-500"),
										tension: 0.4,
										yAxisID: "y",
									},
									{
										label:
											"SEM vs SCADA plot of " +
											far_name3 +
											" Far End (" +
											selectedrows[0].Meter_Far_End +
											" vs " +
											selectedrows[0].Key_Far_End +
											")",
										data: selectedrows[0].far_end_percent,
										fill: false,
										borderColor: documentStyle.getPropertyValue("--green-200"),
										tension: 0.4,
										yAxisID: "y1",
										hidden: true,
									},
									{
										label:
											"SCADA plot of " +
											far_name3 +
											" Far End (" +
											selectedrows[0].Key_Far_End +
											")",
										data: selectedrows[0].Scada_Far_End_data,
										fill: false,
										borderColor: documentStyle.getPropertyValue("--blue-400"),
										tension: 0.4,
										yAxisID: "y",
									},

									{
										label:
											"SEM plot of " +
											far_name3 +
											" Far End (" +
											selectedrows[0].Meter_Far_End +
											")",
										data: selectedrows[0].Meter_Far_End_data,
										fill: false,
										borderColor: documentStyle.getPropertyValue("--pink-400"),
										tension: 0.4,
										yAxisID: "y",
									},
								],
							};
							const options = {
								stacked: false,
								maintainAspectRatio: false,
								animation: REVEAL_ANIMATION,
								aspectRatio: 0.5,
								plugins: {
									zoom: zoomOptions,
									legend: {
										labels: {
											color: textColor,
										},
									},
								},
								scales: {
									x: {
										title: {
											display: true,
											text: "Date Time Block",
										},
										ticks: {
											color: textColorSecondary,
										},
										grid: {
											color: surfaceBorder,
										},
									},
									y: {
										title: {
											display: true,
											text: "SEM & SCADA (To & Far End) Data",
										},
										type: "linear",
										display: true,
										position: "left",
										ticks: {
											color: textColorSecondary,
										},
										grid: {
											color: surfaceBorder,
										},
									},
									y1: {
										title: {
											display: true,
											text: "SEM vs SCADA (To & Far End) Error %",
										},
										type: "linear",
										display: true,
										position: "right",
										ticks: {
											color: textColorSecondary,
										},
										grid: {
											drawOnChartArea: true,
											color: surfaceBorder,
										},
									},
								},
							};

							setChartData1(data);
							setChartOptions1(options);
						}}
						rounded
						text
						severity="danger"
						label={e["to_end_avg_val"] + " %"}
					/>
				</>
			);
		} else if (selectedrows.length > 1) {
			return (
				<>
					<Button
						onClick={() => {
							setgraph_header("To End Graph comparison");
							settable_header("To End comparison Table");
							setrowgraph(true);
							setfar_end_graph(true);
							setto_end_graph(false);
							// setgraph_header("To");
							var To_table_val1 = [];

							const documentStyle = getComputedStyle(document.documentElement);
							const textColor = documentStyle.getPropertyValue("--text-color");
							const textColorSecondary = documentStyle.getPropertyValue(
								"--text-color-secondary"
							);
							const surfaceBorder =
								documentStyle.getPropertyValue("--surface-border");

							const data = {
								labels: original_data.Date_Time,
							};

							var all_datasets = [];

							selectedrows.forEach((g) => {
								To_table_val1.push({
									Feeder_Name: "To End: " + selectedrows[0].Feeder_Name,
									SCADA_Key: selectedrows[0].Key_To_End,
									SEM_Key: selectedrows[0].Meter_To_End,
									SCADA_vs_SCADA: selectedrows[0].scada_avg + " %",
									SEM_vs_SEM: selectedrows[0].sem_avg + " %",
									To_End_Error: selectedrows[0].to_end_avg_val + " %",
									Far_End_Error: selectedrows[0].far_end_avg_val + " %",
								});

								all_datasets.push(
									{
										label:
											"SEM vs SCADA plot of " +
											g.Feeder_Name +
											" To End (" +
											g.Meter_To_End +
											" vs " +
											g.Key_To_End +
											")",
										data: g.to_end_percent,
										fill: false,
										borderColor: documentStyle.getPropertyValue("--green-200"),
										tension: 0.4,
										yAxisID: "y1",
										hidden: true,
									},
									{
										label:
											"SCADA plot of " +
											g.Feeder_Name +
											" To End (" +
											g.Key_To_End +
											")",
										data: invert ? negate(g.Scada_To_End_data) : g.Scada_To_End_data,
										invertable: true, // flipped live by the "Invert" switch
										fill: false,
										borderColor: documentStyle.getPropertyValue("--blue-500"),
										tension: 0.4,
										yAxisID: "y",
									},

									{
										label:
											"SEM plot of " +
											g.Feeder_Name +
											" To End (" +
											g.Meter_To_End +
											")",
										data: invert ? negate(g.Meter_To_End_data) : g.Meter_To_End_data,
										invertable: true, // flipped live by the "Invert" switch
										fill: false,
										borderColor: documentStyle.getPropertyValue("--pink-500"),
										tension: 0.4,
										yAxisID: "y",
									}
								);
							});

							setTo_table_val(To_table_val1);
							data["datasets"] = all_datasets;

							const options = {
								stacked: false,
								maintainAspectRatio: false,
								animation: REVEAL_ANIMATION,
								aspectRatio: 0.5,
								plugins: {
									zoom: zoomOptions,
									legend: {
										labels: {
											color: textColor,
										},
									},
								},
								scales: {
									x: {
										title: {
											display: true,
											text: "Date Time Block",
										},
										ticks: {
											color: textColorSecondary,
										},
										grid: {
											color: surfaceBorder,
										},
									},
									y: {
										type: "linear",
										display: true,
										position: "left",
										title: {
											display: true,
											text: "SEM(To End) & SCADA(Far End) Data",
										},
										ticks: {
											color: textColorSecondary,
										},
										grid: {
											color: surfaceBorder,
										},
									},
									y1: {
										type: "linear",
										display: true,
										position: "right",
										title: {
											display: true,
											text: "SEM(To End) vs SCADA(Far End) Error %",
										},
										ticks: {
											color: textColorSecondary,
										},
										grid: {
											drawOnChartArea: true,
											color: surfaceBorder,
										},
									},
								},
							};

							setChartData1(data);
							setChartOptions1(options);
						}}
						rounded
						text
						severity="danger"
						label={e["to_end_avg_val"] + " %"}
					/>
				</>
			);
		} else {
			return (
				<>
					<Button
						onClick={() => {
							setgraph_header("To End Sem vs Scada Graph");
							settable_header("To End Sem vs Scada Table");
							setrowgraph(true);
							setfar_end_graph(true);
							setto_end_graph(false);
							// setgraph_header("To");
							var To_table_val1 = [];

							To_table_val1.push({
								Feeder_Name: "To End: " + e.Feeder_Name,
								SCADA_Key: e.Key_To_End,
								SEM_Key: e.Meter_To_End,
								SCADA_vs_SCADA: e.scada_avg + " %",
								SEM_vs_SEM: e.sem_avg + " %",
								To_End_Error: e.to_end_avg_val + " %",
								Far_End_Error: e.far_end_avg_val + " %",
							});

							setTo_table_val(To_table_val1);

							const documentStyle = getComputedStyle(document.documentElement);
							const textColor = documentStyle.getPropertyValue("--text-color");
							const textColorSecondary = documentStyle.getPropertyValue(
								"--text-color-secondary"
							);
							const surfaceBorder =
								documentStyle.getPropertyValue("--surface-border");
							const data = {
								labels: original_data.Date_Time,
								datasets: [
									{
										label:
											"SEM vs SCADA plot of " +
											e.Feeder_Name +
											" To End (" +
											e.Meter_To_End +
											" vs " +
											e.Key_To_End +
											")",
										data: e.to_end_percent,
										fill: false,
										borderColor: documentStyle.getPropertyValue("--green-200"),
										tension: 0.4,
										yAxisID: "y1",
									},
									{
										label:
											"SCADA plot of " +
											e.Feeder_Name +
											" To End (" +
											e.Key_To_End +
											")",
										data: invert ? negate(e.Scada_To_End_data) : e.Scada_To_End_data,
										invertable: true, // flipped live by the "Invert" switch
										fill: false,
										borderColor: documentStyle.getPropertyValue("--blue-500"),
										tension: 0.4,
										yAxisID: "y",
									},

									{
										label:
											"SEM plot of " +
											e.Feeder_Name +
											" To End (" +
											e.Meter_To_End +
											")",
										data: invert ? negate(e.Meter_To_End_data) : e.Meter_To_End_data,
										invertable: true, // flipped live by the "Invert" switch
										fill: false,
										borderColor: documentStyle.getPropertyValue("--pink-500"),
										tension: 0.4,
										yAxisID: "y",
									},
								],
							};
							const options = {
								stacked: false,
								maintainAspectRatio: false,
								animation: REVEAL_ANIMATION,
								aspectRatio: 0.5,
								plugins: {
									zoom: zoomOptions,
									legend: {
										labels: {
											color: textColor,
										},
									},
								},
								scales: {
									x: {
										title: {
											display: true,
											text: "Date Time Block",
										},
										ticks: {
											color: textColorSecondary,
										},
										grid: {
											color: surfaceBorder,
										},
									},
									y: {
										title: {
											display: true,
											text: "SCADA(To End) & SEM(To End) Data",
										},
										type: "linear",
										display: true,
										position: "left",
										ticks: {
											color: textColorSecondary,
										},
										grid: {
											color: surfaceBorder,
										},
									},
									y1: {
										title: {
											display: true,
											text: "SCADA(To End) vs SEM(To End) Error %",
										},
										type: "linear",
										display: true,
										position: "right",
										ticks: {
											color: textColorSecondary,
										},
										grid: {
											drawOnChartArea: true,
											color: surfaceBorder,
										},
									},
								},
							};

							setChartData1(data);
							setChartOptions1(options);
						}}
						rounded
						text
						severity="danger"
						label={e["to_end_avg_val"] + " %"}
					/>
				</>
			);
		}
	};

	const rendergraphScada = (e) => {

		var rev_far_name = e.Feeder_Name.split("_");

		if (rev_far_name.length === 4) {
			rev_far_name =
				rev_far_name[0] +
				"_" +
				rev_far_name[2] +
				"_" +
				rev_far_name[1] +
				"_" +
				rev_far_name[3];
		} else if (rev_far_name.length === 3) {
			rev_far_name =
				rev_far_name[0] + "_" + rev_far_name[2] + "_" + rev_far_name[1];
		} else {
			rev_far_name = e.Feeder_Name;
		}

		return (
			<>
				<Button
					onClick={() => {
						setgraph_header("Scada To End vs Scada Far End Graph");
						settable_header("Scada To End vs Scada Far End Table");
						setrowgraph(true);
						setfar_end_graph(true);
						setto_end_graph(false);
						// setgraph_header("To");
						var To_table_val1 = [];

						To_table_val1.push({
							Feeder_Name: e.Feeder_Name,
							To_End_SCADA_Key: e.Key_To_End,
							Far_End_SCADA_Key: e.Key_Far_End,
							SCADA_vs_SCADA: e.scada_avg + " %",
							SEM_vs_SEM: e.sem_avg + " %",
							To_End_Error: e.to_end_avg_val + " %",
							Far_End_Error: e.far_end_avg_val + " %",
						});
						setTo_table_val(To_table_val1);

						const documentStyle = getComputedStyle(document.documentElement);
						const textColor = documentStyle.getPropertyValue("--text-color");
						const textColorSecondary = documentStyle.getPropertyValue(
							"--text-color-secondary"
						);
						const surfaceBorder =
							documentStyle.getPropertyValue("--surface-border");
						const data = {
							labels: original_data.Date_Time,
							datasets: [
								{
									label:
										"SCADA vs SCADA plot of " +
										e.Feeder_Name +
										" To End (" +
										e.Key_To_End +
										" vs " +
										e.Key_Far_End +
										")",
									data: e.scada_error,
									fill: false,
									borderColor: documentStyle.getPropertyValue("--green-200"),
									tension: 0.4,
									yAxisID: "y1",
								},
								{
									label:
										"SCADA To End plot of " +
										e.Feeder_Name +
										" To End (" +
										e.Key_To_End +
										")",
									data: invert ? negate(e.Scada_To_End_data) : e.Scada_To_End_data,
									invertable: true, // flipped live by the "Invert" switch
									fill: false,
									borderColor: documentStyle.getPropertyValue("--blue-500"),
									tension: 0.4,
									yAxisID: "y",
								},

								{
									label:
										"SCADA Far End plot of " +
										rev_far_name +
										" Far End (" +
										e.Key_Far_End +
										")",
									data: e.Scada_Far_End_data,
									fill: false,
									borderColor: documentStyle.getPropertyValue("--pink-500"),
									tension: 0.4,
									yAxisID: "y",
								},
							],
						};
						const options = {
							stacked: false,
							maintainAspectRatio: false,
							animation: REVEAL_ANIMATION,
							aspectRatio: 0.5,
							plugins: {
								zoom: zoomOptions,
								legend: {
									labels: {
										color: textColor,
									},
								},
							},
							scales: {
								x: {
									title: {
										display: true,
										text: "Date Time Block",
									},
									ticks: {
										color: textColorSecondary,
									},
									grid: {
										color: surfaceBorder,
									},
								},
								y: {
									type: "linear",
									display: true,
									position: "left",
									title: {
										display: true,
										text: "SCADA(To End) & SCADA(Far End) Data",
									},
									ticks: {
										color: textColorSecondary,
									},
									grid: {
										color: surfaceBorder,
									},
								},
								y1: {
									type: "linear",
									display: true,
									position: "right",
									title: {
										display: true,
										text: "SCADA(To End) vs SCADA(Far End) Error %",
									},
									ticks: {
										color: textColorSecondary,
									},
									grid: {
										drawOnChartArea: true,
										color: surfaceBorder,
									},
								},
							},
						};

						setChartData1(data);
						setChartOptions1(options);
					}}
					rounded
					text
					severity="secondary"
					label={e["scada_avg"] + " %"}
				/>
			</>
		);
	};

	const rendergraphSem = (e) => {

		var rev_far_name = e.Feeder_Name.split("_");

		if (rev_far_name.length === 4) {
			rev_far_name =
				rev_far_name[0] +
				"_" +
				rev_far_name[2] +
				"_" +
				rev_far_name[1] +
				"_" +
				rev_far_name[3];
		} else if (rev_far_name.length === 3) {
			rev_far_name =
				rev_far_name[0] + "_" + rev_far_name[2] + "_" + rev_far_name[1];
		} else {
			rev_far_name = e.Feeder_Name;
		}

		return (
			<>
				<Button
					onClick={() => {
						setgraph_header("Sem To End vs Sem Far End Graph");
						settable_header("Sem To End vs Sem Far End Table");
						setrowgraph(true);
						setfar_end_graph(true);
						setto_end_graph(false);
						// setgraph_header("To");
						var To_table_val1 = [];

						To_table_val1.push({
							Feeder_Name: e.Feeder_Name,
							To_End_SEM_Key: e.Meter_To_End,
							Far_End_SEM_Key: e.Meter_Far_End,
							SCADA_vs_SCADA: e.scada_avg + " %",
							SEM_vs_SEM: e.sem_avg + " %",
							To_End_Error: e.to_end_avg_val + " %",
							Far_End_Error: e.far_end_avg_val + " %",
						});
						setTo_table_val(To_table_val1);

						const documentStyle = getComputedStyle(document.documentElement);
						const textColor = documentStyle.getPropertyValue("--text-color");
						const textColorSecondary = documentStyle.getPropertyValue(
							"--text-color-secondary"
						);
						const surfaceBorder =
							documentStyle.getPropertyValue("--surface-border");
						const data = {
							labels: original_data.Date_Time,
							datasets: [
								{
									label:
										"SEM vs SEM plot of " +
										e.Feeder_Name +
										" To End (" +
										e.Meter_To_End +
										" vs " +
										e.Key_To_End +
										")",
									data: e.sem_error,
									fill: false,
									borderColor: documentStyle.getPropertyValue("--green-200"),
									tension: 0.4,
									yAxisID: "y1",
								},
								{
									label:
										"SEM To End plot of " +
										e.Feeder_Name +
										" To End (" +
										e.Meter_To_End +
										")",
									data: invert ? negate(e.Meter_To_End_data) : e.Meter_To_End_data,
									invertable: true, // flipped live by the "Invert" switch
									fill: false,
									borderColor: documentStyle.getPropertyValue("--blue-500"),
									tension: 0.4,
									yAxisID: "y",
								},

								{
									label:
										"SEM Far End plot of " +
										rev_far_name +
										" Far End (" +
										e.Meter_Far_End +
										")",
									data: e.Meter_Far_End_data,
									fill: false,
									borderColor: documentStyle.getPropertyValue("--pink-500"),
									tension: 0.4,
									yAxisID: "y",
								},
							],
						};
						const options = {
							stacked: false,
							maintainAspectRatio: false,
							animation: REVEAL_ANIMATION,
							aspectRatio: 0.5,
							plugins: {
								zoom: zoomOptions,
								legend: {
									labels: {
										color: textColor,
									},
								},
							},
							scales: {
								x: {
									title: {
										display: true,
										text: "Date Time Block",
									},
									ticks: {
										color: textColorSecondary,
									},
									grid: {
										color: surfaceBorder,
									},
								},
								y: {
									type: "linear",
									display: true,
									position: "left",
									title: {
										display: true,
										text: "SEM(To End) & SEM(Far End) Data",
									},
									ticks: {
										color: textColorSecondary,
									},
									grid: {
										color: surfaceBorder,
									},
								},
								y1: {
									type: "linear",
									display: true,
									position: "right",
									title: {
										display: true,
										text: "SEM(To End) vs SEM(Far End) Error %",
									},
									ticks: {
										color: textColorSecondary,
									},
									grid: {
										drawOnChartArea: true,
										color: surfaceBorder,
									},
								},
							},
						};

						setChartData1(data);
						setChartOptions1(options);
					}}
					rounded
					text
					severity="secondary"
					label={e["sem_avg"] + " %"}
				/>
			</>
		);
	};

	const avgFilterTemplate = (options) => {
		return (
			<InputNumber
				value={options.value}
				onChange={(e) => options.filterCallback(e.value, options.index)}
			/>
		);
	};

	const saveAsExcelFile = (buffer, fileName) => {
		import("file-saver").then((module) => {
			if (module && module.default) {
				let EXCEL_TYPE =
					"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8";
				let EXCEL_EXTENSION = ".xlsx";
				const data = new Blob([buffer], {
					type: EXCEL_TYPE,
				});

				module.default.saveAs(data, fileName + EXCEL_EXTENSION);
			}
		});
	};

	const handleExport = () => {
		if (chartData1) {
			var excel_data = [];
			for (var i = 0; i < chartData1.labels.length; i++) {
				var t1 = {
					Date: chartData1.labels[i],
				};

				for (var j = 0; j < chartData1.datasets.length; j++) {
					t1[chartData1.datasets[j].label] = chartData1.datasets[j].data[i];
				}

				excel_data.push(t1);
			}
		}
		import("xlsx").then((xlsx) => {
			const worksheet = xlsx.utils.json_to_sheet(excel_data);
			const workbook = { Sheets: { data: worksheet }, SheetNames: ["data"] };
			const excelBuffer = xlsx.write(workbook, {
				bookType: "xlsx",
				type: "array",
			});

			saveAsExcelFile(excelBuffer, chartData1.datasets[0].label);
		});
	};

	const cellClassName = (data) =>
		data
			? String(data).includes("No Key:")
				? "p-max-min"
				: error_names.indexOf(data) > -1
				? "p-error"
				: ""
			: "";

	return (
		<>
			<Loader show={loading_show} label="Generating SEM vs SCADA report…" />

			<BlockUI blocked={blocked} fullScreen />
			<div className="card flex justify-content-center">
				<Dialog
					maximized
					maximizable
					header={graph_header}
					visible={rowgraph}
					style={{ width: "80vw" }}
					onHide={() => setrowgraph(false)}
				>
					<div className="table-toolbar" style={{ marginBottom: 16 }}>
						<label className="flex align-items-center gap-2" style={{ fontWeight: 700 }}>
							<InputSwitch
								tooltip="Click to invert the To-End series"
								checked={invert}
								onChange={(e) => toggleInvert(e.value)}
							/>
							Invert To-End graph
						</label>
						<Button
							icon="pi pi-file-excel"
							severity="success"
							outlined
							label="Export to Excel"
							onClick={handleExport}
						/>
					</div>

					<div className="chart-box" style={{ height: "60vh" }}>
						<Chart ref={graphRef} type="line" data={chartData1} options={chartOptions1} />
					</div>

					<div hidden={far_end_graph}>
						<h4 align="center">{table_header}</h4>
						<DataTable size="small" showGridlines value={Far_table_val}>
							<Column
								field="Feeder_Name"
								header="FEEDER Name"
								style={{ color: "green" }}
							></Column>
							<Column
								align={"center"}
								field="SCADA_Key"
								header="SCADA Key"
							></Column>
							<Column
								align={"center"}
								field="SEM_Key"
								header="SEM Key"
							></Column>
							<Column
								align={"center"}
								field="SCADA_vs_SCADA"
								header="SCADA vs SCADA"
								style={{ color: "blue" }}
							></Column>
							<Column
								align={"center"}
								field="SEM_vs_SEM"
								header="SEM vs SEM"
								style={{ color: "blue" }}
							></Column>
							<Column
								align={"center"}
								field="To_End_Error"
								header="To End Error"
								style={{ color: "red" }}
							></Column>
							<Column
								align={"center"}
								field="Far_End_Error"
								header="Far End Error"
								style={{ color: "red" }}
							></Column>
						</DataTable>
					</div>

					<div hidden={to_end_graph}>
						<h4 align="center">{table_header}</h4>

						{To_table_val ? (
							To_table_val[0]["SCADA_Key"] ? (
								<DataTable size="small" showGridlines value={To_table_val}>
									<Column
										field="Feeder_Name"
										header="FEEDER Name"
										style={{ color: "green" }}
									></Column>
									<Column
										align={"center"}
										field="SCADA_Key"
										header="SCADA Key"
									></Column>
									<Column
										align={"center"}
										field="SEM_Key"
										header="SEM Key"
									></Column>
									<Column
										align={"center"}
										field="SCADA_vs_SCADA"
										header="SCADA vs SCADA"
										style={{ color: "blue" }}
									></Column>
									<Column
										align={"center"}
										field="SEM_vs_SEM"
										header="SEM vs SEM"
										style={{ color: "blue" }}
									></Column>
									<Column
										align={"center"}
										field="To_End_Error"
										header="To End Error"
										style={{ color: "red" }}
									></Column>
									<Column
										align={"center"}
										field="Far_End_Error"
										header="Far End Error"
										style={{ color: "red" }}
									></Column>
								</DataTable>
							) : To_table_val[0]["To_End_SCADA_Key"] ? (
								<DataTable size="small" showGridlines value={To_table_val}>
									<Column
										field="Feeder_Name"
										header="FEEDER Name"
										style={{ color: "green" }}
									></Column>
									<Column
										align={"center"}
										field="To_End_SCADA_Key"
										header="To End SCADA Key"
									></Column>
									<Column
										align={"center"}
										field="Far_End_SCADA_Key"
										header="Far End SCADA Key"
									></Column>
									<Column
										align={"center"}
										field="SCADA_vs_SCADA"
										header="SCADA vs SCADA"
										style={{ color: "blue" }}
									></Column>
									<Column
										align={"center"}
										field="SEM_vs_SEM"
										header="SEM vs SEM"
										style={{ color: "blue" }}
									></Column>
									<Column
										align={"center"}
										field="To_End_Error"
										header="To End Error"
										style={{ color: "red" }}
									></Column>
									<Column
										align={"center"}
										field="Far_End_Error"
										header="Far End Error"
										style={{ color: "red" }}
									></Column>
								</DataTable>
							) : (
								<DataTable size="small" showGridlines value={To_table_val}>
									<Column
										field="Feeder_Name"
										header="FEEDER Name"
										style={{ color: "green" }}
									></Column>
									<Column
										align={"center"}
										field="To_End_SEM_Key"
										header="To End SEM Key"
									></Column>
									<Column
										align={"center"}
										field="Far_End_SEM_Key"
										header="Far End SEM Key"
									></Column>
									<Column
										align={"center"}
										field="SCADA_vs_SCADA"
										header="SCADA vs SCADA"
										style={{ color: "blue" }}
									></Column>
									<Column
										align={"center"}
										field="SEM_vs_SEM"
										header="SEM vs SEM"
										style={{ color: "blue" }}
									></Column>
									<Column
										align={"center"}
										field="To_End_Error"
										header="To End Error"
										style={{ color: "red" }}
									></Column>
									<Column
										align={"center"}
										field="Far_End_Error"
										header="Far End Error"
										style={{ color: "red" }}
									></Column>
								</DataTable>
							)
						) : (
							""
						)}
					</div>
				</Dialog>
			</div>
			<div className="card flex justify-content-center">
				<Toast ref={toast} />
			</div>

			<PageHeader
				tone="violet"
				icon="pi pi-chart-line"
				title="SEM vs SCADA"
				subtitle="Compare meter and SCADA values for every tie-line, spot deviations and download letters & reports."
				homeTo={token ? `/?token=${token}` : "/"}
			/>

			<Panel title="Generate report" icon="pi pi-cog">
				<div className="filter-bar">
					<Field label="Date range (up to last Sunday)" icon="pi pi-calendar" htmlFor="svs-range">
						<Calendar
							inputId="svs-range"
							placeholder="Select date range"
							dateFormat="dd/mm/yy"
							value={date_range}
							onChange={(e) => setdate_range(e.value)}
							showIcon
							selectionMode="range"
							readOnlyInput
							hideOnRangeSelection
							maxDate={calendarMax}
						/>
					</Field>

					<Field label="Quick select" icon="pi pi-bolt">
						<Button
							className={`latest-week-btn ${isLatestWeekSelected ? "is-active" : ""}`}
							outlined={!isLatestWeekSelected}
							icon={isLatestWeekSelected ? "pi pi-check" : "pi pi-calendar-clock"}
							label={
								latestWeek
									? `Latest week · ${moment(latestWeek[0]).format("DD MMM")} – ${moment(
											latestWeek[1]
									  ).format("DD MMM YYYY")}`
									: "Latest week · checking…"
							}
							disabled={!latestWeek}
							tooltip="Newest Monday–Sunday week with both SEM and SCADA data in the database"
							tooltipOptions={{ position: "top" }}
							onClick={selectLatestWeek}
						/>
					</Field>

					<Field label="Offset value" icon="pi pi-sliders-h" htmlFor="svs-offset">
						<InputNumber
							inputId="svs-offset"
							size={5}
							max={1440}
							step={1}
							value={offset}
							onValueChange={(e) => setoffset(e.value)}
							suffix=" MW"
							showButtons
							buttonLayout="horizontal"
							decrementButtonClassName="p-button-secondary p-button-outlined"
							incrementButtonClassName="p-button-secondary p-button-outlined"
							incrementButtonIcon="pi pi-plus"
							decrementButtonIcon="pi pi-minus"
						/>
					</Field>

					<div className="filter-actions">
						<Button
							className="btn-gradient"
							icon="pi pi-play"
							label="Generate Report"
							onClick={() => {
								getSEMvsSCADAreport();
								setBlocked(true);
								setloading_show(true);
							}}
						/>
					</div>
				</div>
			</Panel>

			{show_table && !show_Skeleton && (
				<Panel>
					<EmptyState
						icon="pi pi-chart-line"
						title="No report generated yet"
						text="Pick a date range and offset, then click “Generate Report” to compare SEM and SCADA data for all tie-lines."
					/>
				</Panel>
			)}

			<div hidden={show_table}>
				<Panel title="Filter by constituent" icon="pi pi-filter">
					<div className="chip-group" role="radiogroup">
						{FEEDER_FILTERS.map(([value, label]) => (
							<button
								type="button"
								key={value}
								role="radio"
								aria-checked={FeederFrom === value}
								className={`chip-toggle ${FeederFrom === value ? "active" : ""}`}
								onClick={() => setFeederFrom(value)}
							>
								{label}
								{svs_report_copy && (
									<span style={{ opacity: 0.7, marginLeft: 6 }}>
										{value === "All"
											? svs_report_copy.length
											: svs_report_copy.filter(
													(item) =>
														item["Feeder_From"] === value ||
														item["To_Feeder"] === value
											  ).length}
									</span>
								)}
							</button>
						))}
					</div>
				</Panel>
			</div>

			<Panel hidden={!show_Skeleton} title="Report" icon="pi pi-table">
				<DataTable
					header={header}
					value={items}
					className="p-datatable-striped"
					reorderableColumns
					stripedRows
					size="small"
					sortField="To End Average %"
					sortOrder={-1}
					showGridlines
				>
					<Column
						field="Feeder Name"
						header="Feeder Name"
						style={{ width: "8%" }}
						sortable
						body={bodyTemplate}
						headerClassName="p-head"
					></Column>
					{/* <Column
						field="Feeder Hindi"
						header="Feeder Hindi"
						style={{ width: "8%" }}
						body={bodyTemplate}
						headerClassName="p-head"
					></Column> */}
					<Column
						field="Key To End"
						header="Key To End"
						style={{ width: "7%" }}
						body={bodyTemplate}
						headerClassName="p-head"
					></Column>
					<Column
						field="Key Far End"
						header="Key Far End"
						style={{ width: "7%" }}
						body={bodyTemplate}
						headerClassName="p-head"
					></Column>
					<Column
						field="Meter To End"
						header="Meter To End"
						style={{ width: "8%" }}
						body={bodyTemplate}
						headerClassName="p-head"
					></Column>
					<Column
						field="Meter Far End"
						header="Meter Far End"
						style={{ width: "8%" }}
						body={bodyTemplate}
						headerClassName="p-head"
					></Column>
					<Column
						field="Feeder From"
						header="Feeder From"
						style={{ width: "7%" }}
						body={bodyTemplate}
						headerClassName="p-head"
					></Column>
					<Column
						field="To Feeder"
						header="To Feeder"
						style={{ width: "6%" }}
						body={bodyTemplate}
						headerClassName="p-head"
					></Column>
					<Column
						field="Scada vs Scada %"
						header="Scada vs Scada %"
						style={{ width: "7.5%" }}
						body={bodyTemplate}
						headerClassName="p-head"
					></Column>
					<Column
						field="Sem vs Sem %"
						header="Sem vs Sem %"
						style={{ width: "7.5%" }}
						body={bodyTemplate}
						headerClassName="p-head"
					></Column>
					<Column
						field="To End Average %"
						header="To End Average %"
						style={{ width: "9%" }}
						sortable
						body={bodyTemplate}
						headerClassName="p-head"
					></Column>
					{/* <Column
						field="Far End Max %"
						header="Far End Max %"
						style={{ width: "8%" }}
						body={bodyTemplate}
						headerClassName="p-head"
					></Column>
					<Column
						field="Far End Min %"
						header="Far End Min %"
						style={{ width: "8%" }}
						body={bodyTemplate}
						headerClassName="p-head"
					></Column> */}
					<Column
						field="Far End Average %"
						header="Far End Average %"
						style={{ width: "8%" }}
						sortable
						body={bodyTemplate}
						headerClassName="p-head"
					></Column>
				</DataTable>
			</Panel>
			<Panel
				hidden={show_table}
				title="Tie-line report"
				icon="pi pi-table"
				extra={
					<div className="legend-strip" style={{ marginTop: 0 }}>
						<span>
							<i style={{ background: "color-mix(in srgb, var(--tone-rose) 30%, transparent)" }} /> Error data
						</span>
						<span>
							<i style={{ background: "color-mix(in srgb, var(--tone-amber) 35%, transparent)" }} /> Missing key
						</span>
					</div>
				}
			>
				<DataTable
					scrollHeight="830px"
					filters={filters}
					globalFilterFields={[
						"Feeder_Name",
						"Key_To_End",
						"Key_Far_End",
						"Meter_To_End",
						"Meter_Far_End",
						"Feeder_From",
						"To_Feeder",
					]}
					header={header}
					ref={dt}
					paginator
					rows={10}
					rowsPerPageOptions={[10, 25, 50, svs_report.length]}
					tableStyle={{ minWidth: "50rem" }}
					paginatorTemplate="RowsPerPageDropdown FirstPageLink PrevPageLink CurrentPageReport NextPageLink LastPageLink"
					currentPageReportTemplate="Showing {first} to {last} of Total: {totalRecords} Tie-Lines"
					scrollable
						removableSort
					value={svs_report}
					showGridlines
					reorderableColumns
					rowHover
					size="small"
					sortField="to_end_avg_val"
					sortOrder={-1}
					cellClassName={cellClassName}
					// sortMode="multiple"
					selectionMode="checkbox"
					selection={selectedrows}
					onSelectionChange={(e) => {
						setselectedrows(e.value);
					}}
					dataKey="Feeder_Name"
				>
					<Column
						selectionMode="multiple"
						headerStyle={{ width: "3rem" }}
					></Column>
					<Column
						bodyClassName="Name"
						style={{
							maxWidth: "16rem",
							minWidth: "16rem",

							wordBreak: "break-word",
						}}
						field="Feeder_Name"
						header="Feeder Name"
						sortable
						headerClassName="p-head"
						frozen
					></Column>

					<Column
						style={{
							minWidth: "6rem",
							maxWidth: "6rem",
							wordBreak: "break-word",
						}}
						field="Key_To_End"
						header="Key To End"
						headerClassName="p-head"
					></Column>
					<Column
						style={{
							maxWidth: "6rem",
							minWidth: "6rem",
							wordBreak: "break-word",
						}}
						field="Key_Far_End"
						header="Key Far End"
						headerClassName="p-head"
					></Column>

					<Column
						style={{
							maxWidth: "6rem",
							minWidth: "5rem",
							wordBreak: "break-word",
						}}
						field="Meter_To_End"
						header="Meter To End"
						headerClassName="p-head"
					></Column>

					<Column
						style={{
							maxWidth: "6rem",
							minWidth: "6rem",
							wordBreak: "break-word",
						}}
						field="Meter_Far_End"
						header="Meter Far End"
						headerClassName="p-head"
					></Column>

					<Column
						style={{
							maxWidth: "6rem",
							minWidth: "6rem",
							wordBreak: "break-word",
						}}
						field="Feeder_From"
						header="Feeder From"
						sortable
						headerClassName="p-head"
					></Column>
					<Column
						style={{
							maxWidth: "6rem",
							minWidth: "6rem",
							wordBreak: "break-word",
						}}
						field="To_Feeder"
						header="To Feeder"
						sortable
						headerClassName="p-head"
					></Column>

					<Column
						dataType="numeric"
						filterElement={avgFilterTemplate}
						filter
						filterField="scada_avg"
						alignHeader="center"
						align={"center"}
						style={{
							maxWidth: "8rem",
							minWidth: "8rem",
							wordBreak: "break-word",
						}}
						field="scada_avg"
						header="Scada vs Scada %"
						headerClassName="p-head"
						body={rendergraphScada}
						sortable
					></Column>
					<Column
						dataType="numeric"
						filterElement={avgFilterTemplate}
						filter
						filterField="sem_avg"
						alignHeader="center"
						align={"center"}
						style={{
							maxWidth: "7rem",
							minWidth: "7rem",
							wordBreak: "break-word",
						}}
						field="sem_avg"
						header="Sem vs Sem %"
						headerClassName="p-head"
						body={rendergraphSem}
						sortable
					></Column>

					<Column
						dataType="numeric"
						alignHeader="center"
						align={"center"}
						style={{
							maxWidth: "6rem",
							minWidth: "6rem",
							wordBreak: "break-word",
						}}
						field="to_end_avg_val"
						header="To %"
						filter
						filterField="to_end_avg_val"
						filterElement={avgFilterTemplate}
						sortable
						body={rendergraphtoend}
						headerClassName="p-head"
					></Column>

					<Column
						dataType="numeric"
						exportable
						alignHeader="center"
						align={"center"}
						style={{
							maxWidth: "6rem",
							minWidth: "6rem",
							wordBreak: "break-word",
						}}
						field="far_end_avg_val"
						header="Far%"
						filter
						filterField="far_end_avg_val"
						sortable
						body={rendergraphfarend}
						filterElement={avgFilterTemplate}
						headerClassName="p-head"
					></Column>
				</DataTable>
			</Panel>
		</>
	);
}
export default SemVsScada;
