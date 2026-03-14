// App.jsx
import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import RequireAuth from "./auth/RequireAuth";
import AppLayout from "./layout/AppLayout";

import LoginRegister from "./pages/Auth/LoginRegister";
import Dashboard from "./pages/Dashboard";

import Employees from "./pages/org/Employees";
import EmployeeDetail from "./pages/org/EmployeeDetail";
import Departments from "./pages/org/Departments";
import JobTitles from "./pages/org/JobTitles";

import HeadcountReport from "./pages/reports/HeadcountReport";
import AttendanceReport from "./pages/reports/AttendanceReport";
import Leave from "./pages/leave/Leave";
import Attendance from "./pages/attendance/Attendance";

import Payroll from "./pages/payroll/Payroll";
import Benefits from "./pages/benefits/Benefits";

import Overtime from "./pages/overtime/Overtime";

function ProtectedPage({ children }) {
	return (
		<RequireAuth>
			<AppLayout>{children}</AppLayout>
		</RequireAuth>
	);
}

export default function App() {
	return (
		<Routes>
			<Route path="/" element={<Navigate to="/dashboard" replace />} />
			<Route path="/login" element={<LoginRegister />} />

			<Route
				path="/dashboard"
				element={
					<ProtectedPage>
						<Dashboard />
					</ProtectedPage>
				}
			/>

			<Route
				path="/org/employees"
				element={
					<ProtectedPage>
						<Employees />
					</ProtectedPage>
				}
			/>
			<Route
				path="/org/employees/:id"
				element={
					<ProtectedPage>
						<EmployeeDetail />
					</ProtectedPage>
				}
			/>
			<Route
				path="/org/departments"
				element={
					<ProtectedPage>
						<Departments />
					</ProtectedPage>
				}
			/>
			<Route
				path="/org/job-titles"
				element={
					<ProtectedPage>
						<JobTitles />
					</ProtectedPage>
				}
			/>

			<Route
				path="/reports/headcount"
				element={
					<ProtectedPage>
						<HeadcountReport />
					</ProtectedPage>
				}
			/>

			<Route path="/reports/attendance" element={<ProtectedPage><AttendanceReport /></ProtectedPage>} />

			{/* ✅ bọc ProtectedPage để có sider/menu */}
			<Route
				path="/time/leave"
				element={
					<ProtectedPage>
						<Leave />
					</ProtectedPage>
				}
			/>
			<Route
				path="/time/attendance"
				element={
					<ProtectedPage>
						<Attendance />
					</ProtectedPage>
				}
			/>

			<Route
				path="/time/overtime"
				element={
					<ProtectedPage>
						<Overtime />
					</ProtectedPage>
				}
			/>

			<Route
				path="/payroll"
				element={
					<ProtectedPage>
						<Payroll />
					</ProtectedPage>
				}
			/>
			<Route
				path="/benefits"
				element={
					<ProtectedPage>
						<Benefits />
					</ProtectedPage>
				}
			/>

			<Route path="*" element={<Navigate to="/dashboard" replace />} />
		</Routes>
	);
}