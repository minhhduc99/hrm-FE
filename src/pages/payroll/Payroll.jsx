import React, { useEffect, useMemo, useState } from "react";
import {
    Button,
    Card,
    DatePicker,
    Form,
    Input,
    InputNumber,
    Modal,
    Table,
    Tabs,
    Tag,
    message,
} from "antd";
import dayjs from "dayjs";
import http from "../../api/http";
import { useAuth } from "../../auth/AuthContext";

const { MonthPicker } = DatePicker;

export default function Payroll() {
    const { user } = useAuth();
    const role = (user?.role || "USER").replace("ROLE_", "").toUpperCase();

    const isHR = role === "HR";
    const isAdmin = role === "ADMIN";
    const canCompany = isHR || isAdmin;
    const canManageSalary = isHR || isAdmin;

    const defaultMode = canCompany ? "company" : "mine";
    const [mode, setMode] = useState(defaultMode);

    const [month, setMonth] = useState(dayjs());
    const [loading, setLoading] = useState(false);

    // formula
    const [formula, setFormula] = useState(null);
    const [openFormula, setOpenFormula] = useState(false);
    const [formulaForm] = Form.useForm();
    const [savingFormula, setSavingFormula] = useState(false);

    // payslips
    const [rows, setRows] = useState([]);
    const [q, setQ] = useState("");

    // employees for salary management
    const [employeeRows, setEmployeeRows] = useState([]);
    const [employeeLoading, setEmployeeLoading] = useState(false);
    const [employeeQ, setEmployeeQ] = useState("");

    // generate
    const [openGen, setOpenGen] = useState(false);
    const [genForm] = Form.useForm();
    const [generating, setGenerating] = useState(false);

    // salary profile modal
    const [openSalary, setOpenSalary] = useState(false);
    const [salarySaving, setSalarySaving] = useState(false);
    const [salaryLoading, setSalaryLoading] = useState(false);
    const [salaryForm] = Form.useForm();
    const [selectedEmployee, setSelectedEmployee] = useState(null);

    const ym = () => ({ year: month.year(), month: month.month() + 1 });

    useEffect(() => {
        if (isAdmin && mode === "mine") setMode("company");
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [role]);

    const loadFormula = async () => {
        if (!canCompany) return;
        const res = await http.get("/api/payroll/formula");
        setFormula(res.data);
        formulaForm.setFieldsValue({
            name: res.data?.name || "",
            expression: res.data?.expression || "",
            description: res.data?.description || "",
        });
    };

    const loadPayslips = async () => {
        setLoading(true);
        try {
            if (mode === "company") {
                const { year, month } = ym();
                const res = await http.get(
                    `/api/payroll/payslips/company?year=${year}&month=${month}`
                );
                setRows(res.data || []);
            } else if (mode === "mine") {
                const res = await http.get(`/api/payroll/payslips/mine`);
                setRows(res.data || []);
            }
        } catch (e) {
            message.error(e?.response?.data?.message || "Load payroll failed");
        } finally {
            setLoading(false);
        }
    };

    const loadEmployees = async () => {
        if (!canManageSalary) return;
        setEmployeeLoading(true);
        try {
            const res = await http.get("/api/org/employees");
            setEmployeeRows(res.data || []);
        } catch (e) {
            message.error(e?.response?.data?.message || "Load employees failed");
        } finally {
            setEmployeeLoading(false);
        }
    };

    const openSalaryProfile = async (emp) => {
        if (!emp?.id) return;

        setSelectedEmployee(emp);
        setOpenSalary(true);
        setSalaryLoading(true);

        try {
            const res = await http.get(`/api/payroll/salary-profile/${emp.id}`);
            const data = res.data || {};

            salaryForm.setFieldsValue({
                baseSalary: data.baseSalary ?? 0,
                allowance: data.allowance ?? 0,
                deduction: data.deduction ?? 0,
                overtimeRatePerHour: data.overtimeRatePerHour ?? 0,
                lateFinePerDay: data.lateFinePerDay ?? 0,
                earlyFinePerDay: data.earlyFinePerDay ?? 0,
                bankAccount: data.bankAccount || "",
                taxCode: data.taxCode || "",
            });
        } catch (e) {
            message.error(e?.response?.data?.message || "Load salary profile failed");
            setOpenSalary(false);
            setSelectedEmployee(null);
        } finally {
            setSalaryLoading(false);
        }
    };

    const saveSalaryProfile = async () => {
        if (!selectedEmployee?.id) return;

        try {
            const v = await salaryForm.validateFields();
            setSalarySaving(true);

            await http.put(`/api/payroll/salary-profile/${selectedEmployee.id}`, {
                employeeId: selectedEmployee.id,
                baseSalary: v.baseSalary ?? 0,
                allowance: v.allowance ?? 0,
                deduction: v.deduction ?? 0,
                overtimeRatePerHour: v.overtimeRatePerHour ?? 0,
                lateFinePerDay: v.lateFinePerDay ?? 0,
                earlyFinePerDay: v.earlyFinePerDay ?? 0,
                bankAccount: v.bankAccount || null,
                taxCode: v.taxCode || null,
            });

            message.success("Salary profile updated");
            setOpenSalary(false);
            setSelectedEmployee(null);
            salaryForm.resetFields();
        } catch (e) {
            if (e?.errorFields) return;
            message.error(e?.response?.data?.message || "Save salary profile failed");
        } finally {
            setSalarySaving(false);
        }
    };

    useEffect(() => {
        if (mode === "mine" || mode === "company") {
            loadPayslips();
        } else if (mode === "salary") {
            loadEmployees();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode]);

    useEffect(() => {
        if (mode === "company") loadPayslips();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [month]);

    useEffect(() => {
        loadFormula().catch(() => { });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [role]);

    const saveFormula = async () => {
        try {
            const v = await formulaForm.validateFields();
            setSavingFormula(true);
            const res = await http.put("/api/payroll/formula", v);
            setFormula(res.data);
            message.success("Formula updated");
            setOpenFormula(false);
        } catch (e) {
            if (e?.errorFields) return;
            message.error(e?.response?.data?.message || "Update formula failed");
        } finally {
            setSavingFormula(false);
        }
    };

    const generate = async () => {
        try {
            setGenerating(true);
            const { year, month } = ym();
            const payload = { year, month };

            const res = await http.post("/api/payroll/payslips/generate", payload);
            message.success(`Generated/updated: ${res.data.generated}`);
            setOpenGen(false);
            genForm.resetFields();
            await loadPayslips();
        } catch (e) {
            message.error(e?.response?.data?.message || "Generate payslips failed");
        } finally {
            setGenerating(false);
        }
    };

    const payslipCols = useMemo(() => {
        const money = (v) => (v == null ? "-" : Number(v).toLocaleString());
        const days = (v) => (v == null ? "-" : Number(v).toLocaleString());

        const base = [
            { title: "Year", dataIndex: "year", width: 90 },
            { title: "Month", dataIndex: "month", width: 80 },
            { title: "Working", dataIndex: "workingDays", width: 90 },
            { title: "Paid Leave", dataIndex: "paidLeaveDays", width: 100, render: days },
            { title: "Unpaid Leave", dataIndex: "unpaidLeaveDays", width: 110, render: days },
            { title: "Absent", dataIndex: "absentDays", width: 90 },
            { title: "Late", dataIndex: "lateDays", width: 80 },
            { title: "Early", dataIndex: "earlyLeaveDays", width: 80 },
            { title: "Missing", dataIndex: "missingCheckoutDays", width: 90 },
            { title: "Base", dataIndex: "baseSalary", width: 120, render: money },
            { title: "Allowance", dataIndex: "allowance", width: 120, render: money },
            { title: "Bonus", dataIndex: "bonus", width: 110, render: money },
            { title: "OT", dataIndex: "overtime", width: 110, render: money },
            { title: "Deduction", dataIndex: "deduction", width: 120, render: money },
            {
                title: "NET",
                dataIndex: "netSalary",
                fixed: "right",
                width: 140,
                render: (v) => <b>{money(v)}</b>,
            },
        ];

        if (mode === "company") {
            return [
                { title: "Emp Code", dataIndex: "employeeCode", width: 140 },
                { title: "Employee", dataIndex: "employeeName", width: 220 },
                ...base,
            ];
        }
        return base;
    }, [mode]);

    const salaryCols = useMemo(() => {
        return [
            { title: "Emp Code", dataIndex: "employeeCode", width: 140, render: (v) => v || "-" },
            { title: "Full Name", dataIndex: "fullName", width: 220 },
            { title: "Email", dataIndex: "email", width: 220, render: (v) => v || "-" },
            {
                title: "Department",
                width: 200,
                render: (_, r) => r?.department?.name || "-",
            },
            {
                title: "Status",
                dataIndex: "status",
                width: 120,
                render: (v) => {
                    const s = (v || "").toUpperCase();
                    return s === "ACTIVE" ? <Tag color="green">ACTIVE</Tag> : <Tag>INACTIVE</Tag>;
                },
            },
            {
                title: "Role",
                dataIndex: "userRole",
                width: 130,
                render: (v) => {
                    const r = (v || "EMPLOYEE").replace("ROLE_", "").toUpperCase();
                    if (r === "ADMIN") return <Tag color="red">ADMIN</Tag>;
                    if (r === "HR") return <Tag color="blue">HR</Tag>;
                    if (r === "MANAGER") return <Tag color="gold">MANAGER</Tag>;
                    return <Tag color="green">EMPLOYEE</Tag>;
                },
            },
            ...(isHR
                ? [{
                    title: "Actions",
                    width: 140,
                    fixed: "right",
                    render: (_, r) => (
                        <Button size="small" onClick={() => openSalaryProfile(r)}>
                            Salary profile
                        </Button>
                    ),
                }]
                : []),
        ];
    }, [isHR]);

    const filteredPayslips = useMemo(() => {
        const kw = q.trim().toLowerCase();
        if (!kw || mode !== "company") return rows;
        return (rows || []).filter((r) => {
            const name = (r.employeeName || "").toLowerCase();
            const code = (r.employeeCode || "").toLowerCase();
            return name.includes(kw) || code.includes(kw);
        });
    }, [rows, q, mode]);

    const filteredEmployees = useMemo(() => {
        const kw = employeeQ.trim().toLowerCase();
        if (!kw) return employeeRows;
        return (employeeRows || []).filter((r) => {
            const name = (r.fullName || "").toLowerCase();
            const code = (r.employeeCode || "").toLowerCase();
            const email = (r.email || "").toLowerCase();
            return name.includes(kw) || code.includes(kw) || email.includes(kw);
        });
    }, [employeeRows, employeeQ]);

    const tabs = useMemo(() => {
        const items = [];
        if (!isAdmin) items.push({ key: "mine", label: "My payslips" });
        if (canCompany) items.push({ key: "company", label: "Company payslips" });
        if (canManageSalary) items.push({ key: "salary", label: "Salary Profiles" });
        return items;
    }, [canCompany, canManageSalary, isAdmin]);

    return (
        <div style={{ display: "grid", gap: 14 }}>
            <Card
                title={
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        Payroll <Tag color={isAdmin ? "red" : isHR ? "blue" : "green"}>{role}</Tag>
                    </div>
                }
                extra={
                    <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                        {mode === "company" && (
                            <MonthPicker value={month} onChange={(v) => setMonth(v)} allowClear={false} />
                        )}

                        <Button
                            onClick={() => {
                                if (mode === "salary") loadEmployees();
                                else loadPayslips();
                            }}
                            loading={mode === "salary" ? employeeLoading : loading}
                        >
                            Refresh
                        </Button>

                        {mode === "company" && canCompany && (
                            <Input
                                style={{ width: 260 }}
                                placeholder="Search employee name / code"
                                value={q}
                                onChange={(e) => setQ(e.target.value)}
                                allowClear
                            />
                        )}

                        {mode === "salary" && canManageSalary && (
                            <Input
                                style={{ width: 280 }}
                                placeholder="Search employee name / code / email"
                                value={employeeQ}
                                onChange={(e) => setEmployeeQ(e.target.value)}
                                allowClear
                            />
                        )}

                        {mode === "company" && isHR && (
                            <>
                                <Button
                                    onClick={() => {
                                        setOpenFormula(true);
                                        loadFormula();
                                    }}
                                >
                                    Edit formula
                                </Button>
                                <Button type="primary" onClick={() => setOpenGen(true)}>
                                    Generate payslips
                                </Button>
                            </>
                        )}
                    </div>
                }
            >
                <Tabs activeKey={mode} onChange={setMode} items={tabs} />

                {mode === "company" && formula && (
                    <div style={{ marginTop: 10, fontSize: 12, color: "#667085" }}>
                        Current formula: <code>{formula.expression}</code>
                    </div>
                )}

                {mode === "salary" && (
                    <div style={{ marginTop: 10, fontSize: 12, color: "#667085" }}>
                        Manage employee salary profiles independently from monthly payslip generation.
                    </div>
                )}
            </Card>

            {(mode === "mine" || mode === "company") && (
                <Card title={mode === "company" ? "Company payslips" : "My payslips"} style={{ minWidth: 0 }}>
                    <div style={{ width: "100%", minWidth: 0, overflowX: "auto" }}>
                        <Table
                            rowKey="id"
                            loading={loading}
                            dataSource={filteredPayslips}
                            columns={payslipCols}
                            tableLayout="fixed"
                            scroll={{ x: 1950 }}
                            pagination={{ pageSize: 10 }}
                        />
                    </div>
                </Card>
            )}

            {mode === "salary" && (
                <Card title="Salary Profiles" style={{ minWidth: 0 }}>
                    <div style={{ width: "100%", minWidth: 0, overflowX: "auto" }}>
                        <Table
                            rowKey="id"
                            loading={employeeLoading}
                            dataSource={filteredEmployees}
                            columns={salaryCols}
                            tableLayout="fixed"
                            scroll={{ x: 1250 }}
                            pagination={{ pageSize: 10 }}
                        />
                    </div>
                </Card>
            )}

            <Modal
                title="Payroll formula (HR)"
                open={openFormula}
                onCancel={() => setOpenFormula(false)}
                onOk={saveFormula}
                okText="Save"
                confirmLoading={savingFormula}
                okButtonProps={{ disabled: !isHR }}
            >
                <Form form={formulaForm} layout="vertical">
                    <Form.Item label="Name" name="name">
                        <Input />
                    </Form.Item>

                    <Form.Item
                        label="Expression"
                        name="expression"
                        rules={[{ required: true, message: "Expression is required" }]}
                    >
                        <Input.TextArea
                            rows={4}
                            placeholder="BASE + ALLOWANCE + BONUS + OVERTIME - DEDUCTION - (LATE_DAYS * LATE_FINE_PER_DAY)"
                        />
                    </Form.Item>

                    <Form.Item label="Description" name="description">
                        <Input.TextArea rows={3} />
                    </Form.Item>

                    <div style={{ fontSize: 12, color: "#667085" }}>
                        Variables: BASE, ALLOWANCE, BONUS, OVERTIME, DEDUCTION, WORKING_DAYS,
                        PAID_LEAVE_DAYS, UNPAID_LEAVE_DAYS, ABSENT_DAYS, LATE_DAYS, EARLY_DAYS,
                        MISSING_DAYS, LATE_FINE_PER_DAY, EARLY_FINE_PER_DAY
                    </div>

                    {!isHR && (
                        <div style={{ fontSize: 12, color: "#b42318", marginTop: 8 }}>
                            Admin is read-only.
                        </div>
                    )}
                </Form>
            </Modal>

            <Modal
                title="Generate payslips (HR)"
                open={openGen}
                onCancel={() => setOpenGen(false)}
                onOk={generate}
                okText="Generate"
                confirmLoading={generating}
                okButtonProps={{ disabled: !isHR }}
            >
                <Form form={genForm} layout="vertical">
                    <Form.Item
                        label="Month"
                        help="If generating the current month, the system only calculates up to today."
                    >
                        <Tag>{month.format("YYYY-MM")}</Tag>
                    </Form.Item>
                </Form>
            </Modal>

            <Modal
                title={`Salary profile - ${selectedEmployee?.fullName || ""}`}
                open={openSalary}
                onCancel={() => {
                    setOpenSalary(false);
                    setSelectedEmployee(null);
                    salaryForm.resetFields();
                }}
                onOk={saveSalaryProfile}
                okText="Save"
                confirmLoading={salarySaving}
                okButtonProps={{ disabled: !isHR }}
            >
                <Form form={salaryForm} layout="vertical">
                    <Form.Item label="Employee Code">
                        <Input value={selectedEmployee?.employeeCode || ""} disabled />
                    </Form.Item>

                    <Form.Item label="Employee Name">
                        <Input value={selectedEmployee?.fullName || ""} disabled />
                    </Form.Item>

                    <Form.Item
                        label="Base Salary"
                        name="baseSalary"
                        rules={[{ required: true, message: "Base salary is required" }]}
                    >
                        <InputNumber style={{ width: "100%" }} min={0} step={500000} />
                    </Form.Item>

                    <Form.Item
                        label="Allowance"
                        name="allowance"
                        rules={[{ required: true, message: "Allowance is required" }]}
                    >
                        <InputNumber style={{ width: "100%" }} min={0} step={100000} />
                    </Form.Item>

                    <Form.Item
                        label="Deduction"
                        name="deduction"
                        rules={[{ required: true, message: "Deduction is required" }]}
                    >
                        <InputNumber style={{ width: "100%" }} min={0} step={100000} />
                    </Form.Item>

                    <Form.Item
                        label="Overtime Rate / Hour"
                        name="overtimeRatePerHour"
                        rules={[{ required: true, message: "OT rate is required" }]}
                    >
                        <InputNumber style={{ width: "100%" }} min={0} step={10000} />
                    </Form.Item>

                    <Form.Item
                        label="Late Fine / Day"
                        name="lateFinePerDay"
                        rules={[{ required: true, message: "Late fine is required" }]}
                    >
                        <InputNumber style={{ width: "100%" }} min={0} step={10000} />
                    </Form.Item>

                    <Form.Item
                        label="Early Leave Fine / Day"
                        name="earlyFinePerDay"
                        rules={[{ required: true, message: "Early leave fine is required" }]}
                    >
                        <InputNumber style={{ width: "100%" }} min={0} step={10000} />
                    </Form.Item>

                    <Form.Item label="Bank Account" name="bankAccount">
                        <Input />
                    </Form.Item>

                    <Form.Item label="Tax Code" name="taxCode">
                        <Input />
                    </Form.Item>

                    {salaryLoading && (
                        <div style={{ fontSize: 12, color: "#667085" }}>
                            Loading salary profile...
                        </div>
                    )}

                    {!isHR && (
                        <div style={{ fontSize: 12, color: "#b42318" }}>
                            Admin is read-only.
                        </div>
                    )}
                </Form>
            </Modal>
        </div>
    );
}