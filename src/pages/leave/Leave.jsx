// src/pages/leave/Leave.jsx
import React, { useEffect, useMemo, useState } from "react";
import {
    Button,
    Card,
    DatePicker,
    Form,
    Input,
    Select,
    Table,
    Tag,
    Tabs,
    message,
    Statistic,
    Modal,
} from "antd";
import dayjs from "dayjs";
import http from "../../api/http";
import { useAuth } from "../../auth/AuthContext";

const { RangePicker } = DatePicker;

const TYPE_OPTIONS = [
    { value: "ANNUAL", label: "ANNUAL" },
    { value: "SICK", label: "SICK" },
    { value: "UNPAID", label: "UNPAID" },
];

const SESSION_OPTIONS = [
    { value: "FULL", label: "Cả ngày (1.0)" },
    { value: "AM", label: "Nửa ngày sáng (0.5)" },
    { value: "PM", label: "Nửa ngày chiều (0.5)" },
];

export default function Leave() {
    const { user } = useAuth();
    const role = (user?.role || "USER").toUpperCase();

    const isAdmin = role === "ADMIN";
    const isHR = role === "HR";
    const isManager = role === "MANAGER";
    const isEmployeeLike = ["EMPLOYEE", "MANAGER", "HR"].includes(role);

    const [mode, setMode] = useState(isAdmin || isHR ? "company" : "mine");
    const [range, setRange] = useState([dayjs().startOf("month"), dayjs().endOf("month")]);

    const [rows, setRows] = useState([]);
    const [balance, setBalance] = useState(null);
    const [loading, setLoading] = useState(false);

    const [openCreate, setOpenCreate] = useState(false);
    const [saving, setSaving] = useState(false);
    const [createForm] = Form.useForm();

    // ===== session enable/disable depends on picked range in modal =====
    const pickedRange = Form.useWatch("range", createForm);

    const isSingleDay = useMemo(() => {
        if (!pickedRange || pickedRange.length !== 2) return true;
        const [f, t] = pickedRange;
        if (!f || !t) return true;
        return f.isSame(t, "day");
    }, [pickedRange]);

    // if multi-day => force session FULL
    useEffect(() => {
        if (!isSingleDay) {
            createForm.setFieldsValue({ session: "FULL" });
        }
    }, [isSingleDay, createForm]);

    const fromTo = () => ({
        from: range[0].format("YYYY-MM-DD"),
        to: range[1].format("YYYY-MM-DD"),
    });

    const load = async () => {
        setLoading(true);
        try {
            const { from, to } = fromTo();

            if (mode === "company") {
                const res = await http.get(`/api/leave/all?from=${from}&to=${to}`);
                setRows(res.data || []);
                setBalance(null);
                return;
            }

            if (mode === "team") {
                const res = await http.get(`/api/leave/team?from=${from}&to=${to}&status=PENDING`);
                setRows(res.data || []);
                setBalance(null);
                return;
            }

            // mine
            const listRes = await http.get(`/api/leave/mine?from=${from}&to=${to}`);
            setRows(listRes.data || []);

            // balance: only EMPLOYEE/MANAGER/HR
            if (isEmployeeLike && !isAdmin) {
                const balRes = await http.get(`/api/leave/balance/mine`);
                setBalance(balRes.data || null);
            } else {
                setBalance(null);
            }
        } catch (e) {
            message.error(e?.response?.data?.message || "Load leave failed");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode]);

    const createLeave = async () => {
        try {
            const v = await createForm.validateFields();
            setSaving(true);

            await http.post("/api/leave", {
                type: v.type,
                fromDate: v.range[0].format("YYYY-MM-DD"),
                toDate: v.range[1].format("YYYY-MM-DD"),
                // chỉ cho phép AM/PM khi from==to, multi-day ép FULL
                session: isSingleDay ? (v.session || "FULL") : "FULL",
                reason: v.reason || null,
            });

            message.success("Created leave request");
            setOpenCreate(false);
            createForm.resetFields();
            load();
        } catch (e) {
            if (e?.errorFields) return;
            message.error(e?.response?.data?.message || "Create leave failed");
        } finally {
            setSaving(false);
        }
    };

    const decide = async (id, decision) => {
        if (!(mode === "team" && isManager)) {
            message.info("Only manager can approve/reject");
            return;
        }
        try {
            setSaving(true);
            await http.post(`/api/leave/${id}/decision`, { decision });
            message.success(`${decision} success`);
            load();
        } catch (e) {
            message.error(e?.response?.data?.message || "Decision failed");
        } finally {
            setSaving(false);
        }
    };

    const columns = useMemo(() => {
        const statusTag = (s) => {
            const v = (s || "").toUpperCase();
            if (v === "APPROVED") return <Tag color="green">APPROVED</Tag>;
            if (v === "REJECTED") return <Tag color="red">REJECTED</Tag>;
            return <Tag color="gold">PENDING</Tag>;
        };

        const sessionTag = (s) => {
            const v = (s || "FULL").toUpperCase();
            if (v === "AM") return <Tag color="blue">AM</Tag>;
            if (v === "PM") return <Tag color="purple">PM</Tag>;
            return <Tag>FULL</Tag>;
        };

        const base = [
            { title: "Type", dataIndex: "type", width: 110 },
            { title: "From", dataIndex: "fromDate", width: 120 },
            { title: "To", dataIndex: "toDate", width: 120 },
            // nếu BE có trả session thì hiện, không có thì vẫn ok
            { title: "Session", dataIndex: "session", width: 110, render: sessionTag },
            { title: "Status", dataIndex: "status", width: 120, render: statusTag },
            { title: "Reason", dataIndex: "reason" },
        ];

        const withEmp = [
            { title: "Emp Code", dataIndex: "employeeCode", width: 140 },
            { title: "Full Name", dataIndex: "employeeName", width: 220 },
            {
                title: "Department",
                dataIndex: "departmentName",
                width: 180,
                render: (v) => v || "-",
            },
            ...base,
        ];

        const canApprove = (mode === "team" && isManager);

        if (mode === "team" || mode === "company") {
            return [
                ...withEmp,
                canApprove
                    ? {
                        title: "Actions",
                        width: 180,
                        render: (_, r) => (
                            <div style={{ display: "flex", gap: 8 }}>
                                <Button
                                    size="small"
                                    type="primary"
                                    loading={saving}
                                    onClick={() => decide(r.id, "APPROVE")}
                                >
                                    Approve
                                </Button>
                                <Button
                                    size="small"
                                    danger
                                    loading={saving}
                                    onClick={() => decide(r.id, "REJECT")}
                                >
                                    Reject
                                </Button>
                            </div>
                        ),
                    }
                    : null,
            ].filter(Boolean);
        }

        return base;
    }, [mode, isHR, isManager, saving]);

    const tabsItems = useMemo(() => {
        const items = [];
        if (isEmployeeLike && !isAdmin) items.push({ key: "mine", label: "My requests" });
        if (isManager) items.push({ key: "team", label: "Team approvals" });
        if (isHR || isAdmin) items.push({ key: "company", label: "Company requests" });
        return items;
    }, [isAdmin, isEmployeeLike, isManager, isHR]);

    const roleColor = isAdmin ? "red" : isHR ? "blue" : isManager ? "gold" : "green";

    return (
        <div style={{ display: "grid", gap: 14 }}>
            <Card
                title={
                    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                        Leave <Tag color={roleColor}>{role}</Tag>
                    </div>
                }
                extra={
                    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                        <RangePicker value={range} onChange={(v) => setRange(v)} allowClear={false} />
                        <Button onClick={load} loading={loading}>
                            Refresh
                        </Button>

                        {/* Create only for EMPLOYEE/MANAGER/HR and only in mine */}
                        {mode === "mine" && isEmployeeLike && !isAdmin && (
                            <Button type="primary" onClick={() => setOpenCreate(true)}>
                                New request
                            </Button>
                        )}
                    </div>
                }
            >
                <Tabs activeKey={mode} onChange={setMode} items={tabsItems} />

                {mode === "mine" && balance && (
                    <div style={{ display: "flex", gap: 18, marginTop: 14, flexWrap: "wrap" }}>
                        <Statistic title="Annual entitled" value={balance.annualEntitled} />
                        <Statistic title="Annual used" value={balance.annualUsed} />
                        <Statistic title="Annual remaining" value={balance.annualRemaining} />
                    </div>
                )}
            </Card>

            <Card
                title={
                    mode === "mine"
                        ? "My leave requests"
                        : mode === "team"
                            ? "Team pending approvals"
                            : "Company leave requests"
                }
            >
                <Table
                    rowKey="id"
                    loading={loading}
                    dataSource={rows}
                    columns={columns}
                    pagination={{ pageSize: 10 }}
                />
            </Card>

            <Modal
                title="Create leave request"
                open={openCreate}
                onCancel={() => setOpenCreate(false)}
                onOk={createLeave}
                confirmLoading={saving}
                okText="Create"
            >
                <Form form={createForm} layout="vertical">
                    <Form.Item label="Type" name="type" rules={[{ required: true }]}>
                        <Select options={TYPE_OPTIONS} placeholder="Select type" />
                    </Form.Item>

                    <Form.Item
                        label="Date range"
                        name="range"
                        rules={[{ required: true, message: "Select date range" }]}
                    >
                        <RangePicker allowClear={false} />
                    </Form.Item>

                    <Form.Item
                        label="Session"
                        name="session"
                        initialValue="FULL"
                        tooltip="Chỉ áp dụng khi nghỉ 1 ngày (from = to)"
                    >
                        <Select
                            options={SESSION_OPTIONS}
                            disabled={!isSingleDay}
                            style={!isSingleDay ? { opacity: 0.5 } : undefined}
                        />
                    </Form.Item>

                    {!isSingleDay && (
                        <div style={{ marginTop: -8, fontSize: 12, color: "#667085" }}>
                            * Nghỉ nhiều ngày sẽ tự tính là <b>cả ngày</b> (FULL). Không chọn AM/PM.
                        </div>
                    )}

                    <Form.Item label="Reason (optional)" name="reason">
                        <Input.TextArea rows={3} placeholder="e.g. family reason..." />
                    </Form.Item>
                </Form>
            </Modal>
        </div>
    );
}