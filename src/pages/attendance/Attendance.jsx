import React, { useEffect, useMemo, useState } from "react";
import {
    Button,
    Card,
    DatePicker,
    Form,
    Input,
    Table,
    message,
    Statistic,
    Modal,
    Upload,
    Tabs,
    Switch,
    Tag,
    TimePicker,
    Divider,
    Select,
} from "antd";
import dayjs from "dayjs";
import http from "../../api/http";
import { useAuth } from "../../auth/AuthContext";

const { RangePicker } = DatePicker;

export default function Attendance() {
    const { user } = useAuth();
    const role = (user?.role || "USER").toUpperCase();

    const isHR = role === "HR";
    const isAdmin = role === "ADMIN";
    const isManager = role === "MANAGER";
    const isEmployee = role === "EMPLOYEE";
    const isEmployeeLike = ["EMPLOYEE", "MANAGER", "HR"].includes(role);

    // mode: mine | company
    const canSeeMine = isEmployeeLike && !isAdmin;
    const canSeeCompany = isHR || isAdmin; // ✅ admin cũng xem company
    const defaultMode = canSeeCompany && !canSeeMine ? "company" : "mine";

    const [mode, setMode] = useState(defaultMode);

    const [range, setRange] = useState([dayjs().startOf("month"), dayjs().endOf("month")]);

    // mine/company data
    const [rows, setRows] = useState([]);
    const [summary, setSummary] = useState(null);
    const [loading, setLoading] = useState(false);

    // search (company)
    const [q, setQ] = useState("");

    // note for check-in/out
    const [noteForm] = Form.useForm();
    const [acting, setActing] = useState(false);

    // HR upload
    const [overwrite, setOverwrite] = useState(false);

    // HR edit modal
    const [openEdit, setOpenEdit] = useState(false);
    const [editingRow, setEditingRow] = useState(null);
    const [editForm] = Form.useForm();
    const [savingEdit, setSavingEdit] = useState(false);

    // work rule
    const [ruleLoading, setRuleLoading] = useState(false);
    const [workRule, setWorkRule] = useState({
        startTime: "08:00",
        endTime: "17:30",
        workingDaysMode: "MON_FRI",
        halfDayStartTime: "08:00",
        halfDayEndTime: "12:00",
    });
    const [ruleForm] = Form.useForm();
    const [savingRule, setSavingRule] = useState(false);

    const fromTo = () => ({
        from: range[0].format("YYYY-MM-DD"),
        to: range[1].format("YYYY-MM-DD"),
    });

    // ---------- load ----------
    const loadMine = async () => {
        const { from, to } = fromTo();
        const [listRes, sumRes] = await Promise.all([
            http.get(`/api/attendance/mine?from=${from}&to=${to}`),
            http.get(`/api/attendance/summary/mine?from=${from}&to=${to}`),
        ]);
        setRows(listRes.data || []);
        setSummary(sumRes.data || null);
    };

    const loadCompany = async () => {
        const { from, to } = fromTo();
        const [listRes, sumRes] = await Promise.all([
            http.get(`/api/attendance/all?from=${from}&to=${to}`),
            http.get(`/api/attendance/summary/all?from=${from}&to=${to}`),
        ]);

        const list = listRes.data || [];
        setRows(list);

        // summary/all trả list summary theo employee -> FE tổng hợp nhanh
        const sumList = sumRes.data || [];
        const totalDays = sumList.reduce((acc, x) => acc + (x.totalDays || 0), 0);
        const checkedInDays = sumList.reduce((acc, x) => acc + (x.checkedInDays || 0), 0);
        const missingCheckoutDays = sumList.reduce((acc, x) => acc + (x.missingCheckoutDays || 0), 0);
        const lateDays = sumList.reduce((acc, x) => acc + (x.lateDays || 0), 0);
        const earlyLeaveDays = sumList.reduce((acc, x) => acc + (x.earlyLeaveDays || 0), 0);

        setSummary({
            employeeId: null,
            employeeCode: null,
            employeeName: "COMPANY",
            totalDays,
            checkedInDays,
            missingCheckoutDays,
            lateDays,
            earlyLeaveDays,
        });
    };

    const isOffDay = (workDate) => {
        if (!workDate) return false;
        const d = dayjs(workDate);
        const dow = d.day(); // 0=Sun, 6=Sat

        const mode = workRule?.workingDaysMode || "MON_FRI";

        if (mode === "MON_SAT_FULL") {
            return dow === 0;
        }
        if (mode === "MON_SAT_HALF") {
            return dow === 0; // thứ 7 vẫn là working day
        }
        return dow === 0 || dow === 6; // MON_FRI => Sat, Sun là off
    };

    const load = async () => {
        setLoading(true);
        try {
            if (mode === "company") await loadCompany();
            else await loadMine();
        } catch (e) {
            message.error(e?.response?.data?.message || "Load attendance failed");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        // nếu user không có quyền mine mà đang ở mine -> bật company
        if (mode === "mine" && !canSeeMine && canSeeCompany) setMode("company");
        if (mode === "company" && !canSeeCompany && canSeeMine) setMode("mine");
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [role]);

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode]);

    // ---------- check-in/out (employee-like only, NOT admin) ----------
    const checkIn = async () => {
        try {
            setActing(true);
            const note = noteForm.getFieldValue("note") || null;
            await http.post("/api/attendance/check-in", { note });
            message.success("Checked-in");
            await loadMine();
        } catch (e) {
            message.error(e?.response?.data?.message || "Check-in failed");
        } finally {
            setActing(false);
        }
    };

    const checkOut = async () => {
        try {
            setActing(true);
            const note = noteForm.getFieldValue("note") || null;
            await http.post("/api/attendance/check-out", { note });
            message.success("Checked-out");
            await loadMine();
        } catch (e) {
            message.error(e?.response?.data?.message || "Check-out failed");
        } finally {
            setActing(false);
        }
    };

    // ---------- HR upload ----------
    const uploadProps = {
        accept: ".csv",
        maxCount: 1,
        showUploadList: true,
        beforeUpload: async (file) => {
            try {
                setLoading(true);
                const fd = new FormData();
                fd.append("file", file);

                const res = await http.post(`/api/attendance/import?overwrite=${overwrite}`, fd, {
                    headers: { "Content-Type": "multipart/form-data" },
                });

                message.success(
                    `Imported: ${res.data.successRows}/${res.data.totalRows} (skipped ${res.data.skippedRows}, errors ${res.data.errorRows})`
                );

                if (res.data?.errors?.length) console.log("Import errors:", res.data.errors);

                await loadCompany();
            } catch (e) {
                message.error(e?.response?.data?.message || "Import failed");
            } finally {
                setLoading(false);
            }
            return false;
        },
    };

    const downloadCsv = async (url, filename) => {
        try {
            setLoading(true);

            // lấy Authorization từ localStorage giống http.js
            const basic = localStorage.getItem("basicAuth"); // "Basic xxx"

            const res = await fetch(`http://localhost:8081${url}`, {
                method: "GET",
                headers: {
                    Authorization: basic || "",
                    "X-Requested-With": "XMLHttpRequest",
                },
            });

            if (!res.ok) {
                const txt = await res.text();
                throw new Error(txt || `HTTP ${res.status}`);
            }

            const blob = await res.blob();
            const a = document.createElement("a");
            const href = window.URL.createObjectURL(blob);
            a.href = href;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(href);

            message.success("Exported");
        } catch (e) {
            message.error(e?.message || "Export failed");
        } finally {
            setLoading(false);
        }
    };

    // ---------- HR edit ----------
    const openEditModal = (row) => {
        setEditingRow(row);
        setOpenEdit(true);

        editForm.setFieldsValue({
            checkIn: row?.checkIn ? dayjs(row.checkIn) : null,
            checkOut: row?.checkOut ? dayjs(row.checkOut) : null,
            note: row?.note || null,
            reason: "",
        });
    };

    const submitEdit = async () => {
        if (!editingRow?.id) return;
        try {
            const v = await editForm.validateFields();
            setSavingEdit(true);

            await http.patch(`/api/attendance/${editingRow.id}`, {
                checkIn: v.checkIn ? v.checkIn.toISOString() : null,
                checkOut: v.checkOut ? v.checkOut.toISOString() : null,
                note: v.note || null,
                reason: v.reason || null,
            });

            message.success("Updated attendance");
            setOpenEdit(false);
            setEditingRow(null);
            await loadCompany();
        } catch (e) {
            if (e?.errorFields) return;
            message.error(e?.response?.data?.message || "Update failed");
        } finally {
            setSavingEdit(false);
        }
    };

    // ---------- Work rule (HR set, Admin view only) ----------
    const loadWorkRule = async () => {
        setRuleLoading(true);
        try {
            const res = await http.get("/api/attendance/work-rule");
            const data = res.data || {
                startTime: "08:00",
                endTime: "17:30",
                workingDaysMode: "MON_FRI",
                halfDayStartTime: "08:00",
                halfDayEndTime: "12:00",
            };
            setWorkRule(data);

            ruleForm.setFieldsValue({
                startTime: dayjs(data.startTime, "HH:mm"),
                endTime: dayjs(data.endTime, "HH:mm"),
                workingDaysMode: data.workingDaysMode || "MON_FRI",
                halfDayStartTime: dayjs(data.halfDayStartTime || "08:00", "HH:mm"),
                halfDayEndTime: dayjs(data.halfDayEndTime || "12:00", "HH:mm"),
            });
        } catch (e) {
            message.error(e?.response?.data?.message || "Load work rule failed");
        } finally {
            setRuleLoading(false);
        }
    };

    const saveWorkRule = async () => {
        try {
            const v = await ruleForm.validateFields();
            setSavingRule(true);

            const payload = {
                startTime: v.startTime.format("HH:mm"),
                endTime: v.endTime.format("HH:mm"),
                workingDaysMode: v.workingDaysMode,
                halfDayStartTime: v.halfDayStartTime ? v.halfDayStartTime.format("HH:mm") : null,
                halfDayEndTime: v.halfDayEndTime ? v.halfDayEndTime.format("HH:mm") : null,
            };

            const res = await http.put("/api/attendance/work-rule", payload);
            setWorkRule(res.data);
            message.success("Work rule updated");

            await load();
        } catch (e) {
            if (e?.errorFields) return;
            message.error(e?.response?.data?.message || "Update work rule failed");
        } finally {
            setSavingRule(false);
        }
    };

    useEffect(() => {
        if (canSeeCompany) loadWorkRule();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [role]);

    // ---------- columns ----------
    const fmtMinutes = (m) => {
        if (m == null) return "";
        const mins = Number(m);
        if (Number.isNaN(mins) || mins <= 0) return "";
        const h = Math.floor(mins / 60);
        const mm = mins % 60;
        if (h <= 0) return `${mm}m`;
        if (mm === 0) return `${h}h`;
        return `${h}h${mm}m`; // 1h15m
    };

    const tagLate = (row) => {
        if (isOffDay(row?.workDate)) return <Tag>Off day</Tag>;
        if (!row?.late) return "-";
        const t = fmtMinutes(row.lateMinutes);
        return <Tag color="red">Late{t ? ` (${t})` : ""}</Tag>;
    };

    const tagEarly = (row) => {
        if (isOffDay(row?.workDate)) return <Tag>Off day</Tag>;
        if (!row?.earlyLeave) return "-";
        const t = fmtMinutes(row.earlyLeaveMinutes);
        return <Tag color="orange">Early{t ? ` (${t})` : ""}</Tag>;
    };

    const columnsMine = useMemo(
        () => [
            { title: "Date", dataIndex: "workDate", width: 120 },
            {
                title: "Check-in",
                dataIndex: "checkIn",
                width: 180,
                render: (v) => (v ? dayjs(v).format("YYYY-MM-DD HH:mm") : "-"),
            },
            {
                title: "Check-out",
                dataIndex: "checkOut",
                width: 180,
                render: (v) => (v ? dayjs(v).format("YYYY-MM-DD HH:mm") : "-"),
            },
            { title: "Late", width: 120, render: (_, r) => tagLate(r) },
            { title: "Early", width: 140, render: (_, r) => tagEarly(r) },
            { title: "Note", dataIndex: "note" },
        ],
        [workRule]
    );

    const columnsCompany = useMemo(() => {
        const base = [
            { title: "Emp Code", dataIndex: "employeeCode", width: 140, render: (v) => v || "-" },
            { title: "Employee", dataIndex: "employeeName", width: 220, render: (v) => v || "-" },
            { title: "Date", dataIndex: "workDate", width: 120 },
            {
                title: "Check-in",
                dataIndex: "checkIn",
                width: 180,
                render: (v) => (v ? dayjs(v).format("YYYY-MM-DD HH:mm") : "-"),
            },
            {
                title: "Check-out",
                dataIndex: "checkOut",
                width: 180,
                render: (v) => (v ? dayjs(v).format("YYYY-MM-DD HH:mm") : "-"),
            },
            { title: "Late", width: 120, render: (_, r) => tagLate(r) },
            { title: "Early", width: 140, render: (_, r) => tagEarly(r) },
            { title: "Note", dataIndex: "note" },
        ];

        if (isHR) {
            base.push({
                title: "Actions",
                width: 110,
                render: (_, r) => (
                    <Button size="small" onClick={() => openEditModal(r)}>
                        Edit
                    </Button>
                ),
            });
        }

        return base;
    }, [isHR, workRule]);

    const tabs = useMemo(() => {
        const items = [];
        if (canSeeMine) items.push({ key: "mine", label: "My attendance" });
        if (canSeeCompany) items.push({ key: "company", label: "Company view" });
        return items;
    }, [canSeeMine, canSeeCompany]);

    // search filter for company
    const filteredCompanyRows = useMemo(() => {
        if (mode !== "company") return rows;
        const kw = q.trim().toLowerCase();
        if (!kw) return rows;
        return (rows || []).filter((r) => {
            const name = (r.employeeName || "").toLowerCase();
            const code = (r.employeeCode || "").toLowerCase();
            const note = (r.note || "").toLowerCase();
            return name.includes(kw) || code.includes(kw) || note.includes(kw);
        });
    }, [rows, q, mode]);

    const { from, to } = fromTo();
    const exportUrl = mode === "company"
        ? `/api/attendance/export/all?from=${from}&to=${to}`
        : `/api/attendance/export/mine?from=${from}&to=${to}`;

    const exportName = mode === "company"
        ? `attendance-company-${from}-to-${to}.csv`
        : `attendance-mine-${from}-to-${to}.csv`;

    return (
        <div style={{ display: "grid", gap: 14 }}>
            <Card
                title={
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        Attendance
                        <Tag color={isAdmin ? "red" : isHR ? "blue" : isManager ? "gold" : "green"}>{role}</Tag>
                    </div>
                }
                extra={
                    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                        <RangePicker value={range} onChange={(v) => setRange(v)} allowClear={false} />
                        <Button onClick={load} loading={loading}>
                            Refresh
                        </Button>

                        <Button onClick={() => downloadCsv(exportUrl, exportName)} disabled={mode === "company" && !(isHR || isAdmin)}>
                            Export CSV
                        </Button>
                    </div>
                }
            >
                <Tabs activeKey={mode} onChange={setMode} items={tabs} />

                {/* Summary */}
                {summary && (
                    <div style={{ display: "flex", gap: 18, marginTop: 14, flexWrap: "wrap" }}>
                        <Statistic title="Total days (records)" value={summary.totalDays} />
                        <Statistic title="Checked-in days" value={summary.checkedInDays} />
                        <Statistic title="Missing checkout" value={summary.missingCheckoutDays} />
                        <Statistic title="Late days" value={summary.lateDays} />
                        <Statistic title="Early leave days" value={summary.earlyLeaveDays} />
                    </div>
                )}

                {/* MINE */}
                {mode === "mine" && canSeeMine && (
                    <div style={{ marginTop: 14, display: "grid", gap: 12 }}>
                        {/* check in/out only for EMPLOYEE/MANAGER/HR (not admin) */}
                        <div style={{ display: "flex", gap: 14, alignItems: "flex-end", flexWrap: "wrap" }}>
                            <Form form={noteForm} layout="vertical" style={{ minWidth: 320 }}>
                                <Form.Item label="Note (optional)" name="note">
                                    <Input placeholder="e.g. work from home, meeting..." />
                                </Form.Item>
                            </Form>

                            <div style={{ display: "flex", gap: 10 }}>
                                <Button type="primary" loading={acting} onClick={checkIn}>
                                    Check-in
                                </Button>
                                <Button loading={acting} onClick={checkOut}>
                                    Check-out
                                </Button>
                            </div>
                        </div>

                        <Card title="My records">
                            <Table
                                rowKey="id"
                                loading={loading}
                                dataSource={rows}
                                columns={columnsMine}
                                pagination={{ pageSize: 10 }}
                            />
                        </Card>
                    </div>
                )}

                {/* COMPANY */}
                {mode === "company" && canSeeCompany && (
                    <div style={{ marginTop: 14, display: "grid", gap: 12 }}>
                        <Card
                            title="Company tools"
                            extra={
                                isHR ? (
                                    <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                                            <span style={{ fontSize: 12 }}>Overwrite</span>
                                            <Switch checked={overwrite} onChange={setOverwrite} />
                                        </div>
                                        <Upload {...uploadProps}>
                                            <Button>Upload CSV</Button>
                                        </Upload>
                                    </div>
                                ) : (
                                    <div style={{ fontSize: 12, color: "#667085" }}>Admin is read-only</div>
                                )
                            }
                        >
                            <div style={{ display: "grid", gap: 10 }}>
                                <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                                    <Input
                                        style={{ width: 320 }}
                                        placeholder="Search by employee name / code / note"
                                        value={q}
                                        onChange={(e) => setQ(e.target.value)}
                                        allowClear
                                    />
                                </div>

                                <Divider style={{ margin: "6px 0" }} />

                                {/* Work rule */}
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
                                    <div>
                                        <div style={{ fontWeight: 700, marginBottom: 6 }}>Work rule</div>
                                        <div style={{ fontSize: 12, color: "#667085" }}>
                                            Current: {workRule?.startTime || "08:00"} → {workRule?.endTime || "17:30"} · {
                                                workRule?.workingDaysMode === "MON_SAT_HALF"
                                                    ? `Mon - Sat morning (${workRule?.halfDayStartTime || "08:00"} → ${workRule?.halfDayEndTime || "12:00"})`
                                                    : workRule?.workingDaysMode === "MON_SAT_FULL"
                                                        ? "Mon - Sat"
                                                        : "Mon - Fri"
                                            }
                                        </div>
                                    </div>

                                    <Button onClick={loadWorkRule} loading={ruleLoading}>
                                        Reload rule
                                    </Button>
                                </div>

                                <Form
                                    form={ruleForm}
                                    layout="inline"
                                    style={{ marginTop: 8 }}
                                    initialValues={{
                                        startTime: dayjs("08:00", "HH:mm"),
                                        endTime: dayjs("17:30", "HH:mm"),
                                        workingDaysMode: "MON_FRI",
                                        halfDayStartTime: dayjs("08:00", "HH:mm"),
                                        halfDayEndTime: dayjs("12:00", "HH:mm"),
                                    }}
                                >
                                    <Form.Item
                                        label="Start"
                                        name="startTime"
                                        rules={[{ required: true, message: "Start required" }]}
                                    >
                                        <TimePicker format="HH:mm" />
                                    </Form.Item>

                                    <Form.Item
                                        label="End"
                                        name="endTime"
                                        rules={[{ required: true, message: "End required" }]}
                                    >
                                        <TimePicker format="HH:mm" />
                                    </Form.Item>

                                    <Form.Item
                                        label="Working days"
                                        name="workingDaysMode"
                                        rules={[{ required: true, message: "Working days mode required" }]}
                                    >
                                        <Select
                                            style={{ minWidth: 220 }}
                                            options={[
                                                { value: "MON_FRI", label: "Monday - Friday" },
                                                { value: "MON_SAT_HALF", label: "Monday - Saturday morning" },
                                                { value: "MON_SAT_FULL", label: "Monday - Saturday full day" },
                                            ]}
                                        />
                                    </Form.Item>

                                    <Form.Item shouldUpdate={(prev, cur) => prev.workingDaysMode !== cur.workingDaysMode} noStyle>
                                        {({ getFieldValue }) =>
                                            getFieldValue("workingDaysMode") === "MON_SAT_HALF" ? (
                                                <>
                                                    <Form.Item
                                                        label="Half-day start"
                                                        name="halfDayStartTime"
                                                        rules={[{ required: true, message: "Half-day start required" }]}
                                                    >
                                                        <TimePicker format="HH:mm" />
                                                    </Form.Item>

                                                    <Form.Item
                                                        label="Half-day end"
                                                        name="halfDayEndTime"
                                                        rules={[{ required: true, message: "Half-day end required" }]}
                                                    >
                                                        <TimePicker format="HH:mm" />
                                                    </Form.Item>
                                                </>
                                            ) : null
                                        }
                                    </Form.Item>

                                    {isHR ? (
                                        <Button type="primary" onClick={saveWorkRule} loading={savingRule}>
                                            Save rule
                                        </Button>
                                    ) : (
                                        <Tag color="default">HR only</Tag>
                                    )}
                                </Form>
                            </div>
                        </Card>

                        <Card title="Company attendance">
                            <Table
                                rowKey="id"
                                loading={loading}
                                dataSource={filteredCompanyRows}
                                columns={columnsCompany}
                                pagination={{ pageSize: 10 }}
                            />
                        </Card>
                    </div>
                )}
            </Card>

            {/* HR Edit Modal */}
            <Modal
                title={`Edit attendance (id=${editingRow?.id || "-"})`}
                open={openEdit}
                onCancel={() => setOpenEdit(false)}
                onOk={submitEdit}
                okText="Save"
                confirmLoading={savingEdit}
                okButtonProps={{ disabled: !isHR }}
            >
                <Form form={editForm} layout="vertical">
                    <Form.Item label="Check-in" name="checkIn">
                        <DatePicker showTime style={{ width: "100%" }} />
                    </Form.Item>

                    <Form.Item label="Check-out" name="checkOut">
                        <DatePicker showTime style={{ width: "100%" }} />
                    </Form.Item>

                    <Form.Item label="Note" name="note">
                        <Input />
                    </Form.Item>

                    <Form.Item
                        label="Reason (audit)"
                        name="reason"
                        rules={[{ required: true, message: "Reason is required" }]}
                    >
                        <Input.TextArea rows={3} />
                    </Form.Item>

                    {!isHR && (
                        <div style={{ fontSize: 12, color: "#b42318" }}>
                            Admin is read-only. Only HR can edit attendance.
                        </div>
                    )}
                </Form>
            </Modal>
        </div>
    );
}