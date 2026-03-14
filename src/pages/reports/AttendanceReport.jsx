// src/pages/reports/AttendanceReport.jsx
import React, { useEffect, useMemo, useState } from "react";
import { Card, DatePicker, Select, Skeleton, Tag, message, Empty } from "antd";
import dayjs from "dayjs";
import http from "../../api/http";
import { useAuth } from "../../auth/AuthContext";

import {
	ResponsiveContainer,
	BarChart,
	Bar,
	LineChart,
	Line,
	XAxis,
	YAxis,
	Tooltip,
	Legend,
} from "recharts";

const { YearPicker } = DatePicker;

export default function AttendanceReport() {
	const { user } = useAuth();
	const role = (user?.role || "USER").replace("ROLE_", "").toUpperCase();
	const isAdmin = role === "ADMIN";
	const isHR = role === "HR";

	const [year, setYear] = useState(dayjs());
	const [loading, setLoading] = useState(true);

	const [departments, setDepartments] = useState([]);
	const [deptId, setDeptId] = useState(null); // HR/ADMIN filter

	const [rows, setRows] = useState([]); // monthly stats

	// ---- helpers ----
	const fmtMonth = (m) => String(m).padStart(2, "0");

	const toHoursLabel = (mins) => {
		const m = Number(mins || 0);
		if (!m) return "0h";
		const h = Math.floor(m / 60);
		const mm = m % 60;
		if (h <= 0) return `${mm}m`;
		if (mm === 0) return `${h}h`;
		return `${h}h${mm}m`;
	};

	const anyOtData = useMemo(() => {
		return (rows || []).some((x) => Number(x.otMinutes || 0) > 0);
	}, [rows]);

	const chartData = useMemo(() => {
		return (rows || []).map((x) => ({
			...x,
			monthLabel: `${fmtMonth(x.month)}/${year.year()}`,
			otHours: Number(x.otMinutes || 0) / 60,
		}));
	}, [rows, year]);

	// ---- load ----
	const loadDepartments = async () => {
		// HR/ADMIN có filter department; manager/employee không cần
		if (!(isAdmin || isHR)) return;
		try {
			const res = await http.get("/api/org/departments");
			setDepartments(res.data || []);
		} catch (e) {
			setDepartments([]);
		}
	};

	const loadReport = async () => {
		setLoading(true);
		try {
			const y = year.year();
			const qs = new URLSearchParams({ year: String(y) });
			if ((isAdmin || isHR) && deptId) qs.set("departmentId", String(deptId));

			const res = await http.get(`/api/reports/attendance/monthly?${qs.toString()}`);
			setRows(res.data || []);
		} catch (e) {
			message.error(e?.response?.data?.message || "Load attendance report failed");
			setRows([]);
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		loadDepartments();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [role]);

	useEffect(() => {
		loadReport();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [year, deptId]);

	const roleColor = isAdmin ? "red" : isHR ? "blue" : "green";

	return (
		<div style={{ display: "grid", gap: 14 }}>
			<Card
				title={
					<div style={{ display: "flex", gap: 10, alignItems: "center" }}>
						Attendance Report <Tag color={roleColor}>{role}</Tag>
					</div>
				}
				extra={
					<div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
						<YearPicker value={year} onChange={(v) => setYear(v)} allowClear={false} />

						{(isAdmin || isHR) && (
							<Select
								style={{ width: 260 }}
								value={deptId}
								onChange={setDeptId}
								allowClear
								placeholder="Filter by department (optional)"
								options={(departments || []).map((d) => ({
									value: d.id,
									label: `${d.code || d.id} - ${d.name}`,
								}))}
							/>
						)}
					</div>
				}
			>
				<div style={{ fontSize: 12, color: "#667085" }}>
					• WorkingDays = số bản ghi attendance trong tháng • Late/Early dựa theo Work Rule • OT: hiện đang <b>No data</b> nếu bạn chưa có module OT
				</div>
			</Card>

			{/* Chart 1: Working vs Checked-in */}
			<Card title="Working days vs Checked-in days (monthly)" styles={{ body: { padding: 16 } }}>
				{loading ? (
					<Skeleton active paragraph={{ rows: 8 }} />
				) : rows.length === 0 ? (
					<Empty description="No data" />
				) : (
					<div style={{ width: "100%", height: 320 }}>
						<ResponsiveContainer>
							<BarChart data={chartData}>
								<XAxis dataKey="monthLabel" />
								<YAxis />
								<Tooltip />
								<Legend />
								<Bar dataKey="workingDays" name="Working days" />
								<Bar dataKey="checkedInDays" name="Checked-in days" />
							</BarChart>
						</ResponsiveContainer>
					</div>
				)}
			</Card>

			{/* Chart 2: Late/Early */}
			<Card title="Late/Early trend (monthly)" styles={{ body: { padding: 16 } }}>
				{loading ? (
					<Skeleton active paragraph={{ rows: 8 }} />
				) : rows.length === 0 ? (
					<Empty description="No data" />
				) : (
					<div style={{ width: "100%", height: 320 }}>
						<ResponsiveContainer>
							<LineChart data={chartData}>
								<XAxis dataKey="monthLabel" />
								<YAxis />
								<Tooltip />
								<Legend />
								<Line type="monotone" dataKey="lateDays" name="Late days" />
								<Line type="monotone" dataKey="earlyLeaveDays" name="Early leave days" />
								<Line type="monotone" dataKey="missingCheckoutDays" name="Missing checkout" />
							</LineChart>
						</ResponsiveContainer>
					</div>
				)}
			</Card>

			{/* Chart 3: OT */}
			<Card title="Overtime (monthly)" styles={{ body: { padding: 16 } }}>
				{loading ? (
					<Skeleton active paragraph={{ rows: 6 }} />
				) : rows.length === 0 ? (
					<Empty description="No data" />
				) : !anyOtData ? (
					<Empty description="No OT data yet" />
				) : (
					<div style={{ width: "100%", height: 320 }}>
						<ResponsiveContainer>
							<BarChart data={chartData}>
								<XAxis dataKey="monthLabel" />
								<YAxis />
								<Tooltip formatter={(v, _, p) => [toHoursLabel((p?.payload?.otMinutes || 0)), "OT"]} />
								<Legend />
								<Bar dataKey="otHours" name="OT (hours)" />
							</BarChart>
						</ResponsiveContainer>
					</div>
				)}
			</Card>
		</div>
	);
}