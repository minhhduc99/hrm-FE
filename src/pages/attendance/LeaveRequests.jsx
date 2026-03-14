import React, { useEffect, useMemo, useState } from "react";
import { Button, Card, DatePicker, Form, Input, Select, Table, Tag, message } from "antd";
import dayjs from "dayjs";
import http from "../../api/http";

const { RangePicker } = DatePicker;

const TYPE_OPTIONS = [
    { value: "ANNUAL", label: "Annual leave" },
    { value: "SICK", label: "Sick leave" },
    { value: "UNPAID", label: "Unpaid leave" },
    { value: "OTHER", label: "Other" },
];

function statusTag(status) {
    const map = {
        PENDING: { color: "gold", text: "PENDING" },
        APPROVED: { color: "green", text: "APPROVED" },
        REJECTED: { color: "red", text: "REJECTED" },
        CANCELLED: { color: "default", text: "CANCELLED" },
    };
    const s = map[status] || { color: "default", text: status };
    return <Tag color={s.color}>{s.text}</Tag>;
}

export default function LeaveRequests() {
    const [form] = Form.useForm();
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(false);
    const [creating, setCreating] = useState(false);

    const load = async () => {
        setLoading(true);
        try {
            const res = await http.get("/api/attendance/leaves");
            setRows(res.data || []);
        } catch (e) {
            message.error(e?.response?.data?.message || "Load leave requests failed");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, []);

    const onCreate = async () => {
        try {
            const values = await form.validateFields();
            setCreating(true);

            const [start, end] = values.range;
            await http.post("/api/attendance/leaves", {
                type: values.type,
                startDate: start.format("YYYY-MM-DD"),
                endDate: end.format("YYYY-MM-DD"),
                reason: values.reason || null,
            });

            message.success("Created leave request");
            form.resetFields();
            load();
        } catch (e) {
            if (e?.errorFields) return;
            message.error(e?.response?.data?.message || "Create failed");
        } finally {
            setCreating(false);
        }
    };

    const act = async (id, action) => {
        try {
            await http.put(`/api/attendance/leaves/${id}/${action}`);
            message.success(`${action.toUpperCase()} success`);
            load();
        } catch (e) {
            message.error(e?.response?.data?.message || `${action} failed`);
        }
    };

    const columns = useMemo(
        () => [
            { title: "ID", dataIndex: "id", width: 70 },
            { title: "Employee", render: (_, r) => `${r.employeeCode || "-"} - ${r.employeeName || "-"}` },
            { title: "Type", dataIndex: "type", width: 120 },
            {
                title: "Date",
                render: (_, r) => `${r.startDate} → ${r.endDate}`,
                width: 220,
            },
            { title: "Reason", dataIndex: "reason" },
            {
                title: "Status",
                dataIndex: "status",
                width: 130,
                render: (s) => statusTag(s),
            },
            { title: "Approved By", dataIndex: "approvedBy", width: 160 },
            {
                title: "Actions",
                width: 240,
                render: (_, r) => (
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        {/* Admin/HR/Manager dùng approve/reject; Employee dùng cancel.
                Nếu role không đúng, BE sẽ chặn và FE sẽ báo lỗi. */}
                        <Button size="small" onClick={() => act(r.id, "approve")} disabled={r.status !== "PENDING"}>
                            Approve
                        </Button>
                        <Button size="small" danger onClick={() => act(r.id, "reject")} disabled={r.status !== "PENDING"}>
                            Reject
                        </Button>
                        <Button size="small" onClick={() => act(r.id, "cancel")} disabled={r.status !== "PENDING"}>
                            Cancel
                        </Button>
                    </div>
                ),
            },
        ],
        []
    );

    return (
        <div style={{ display: "grid", gap: 14 }}>
            <Card
                title="Leave request"
                styles={{ body: { paddingTop: 12 } }}
            >
                <Form form={form} layout="vertical">
                    <div style={{ display: "grid", gridTemplateColumns: "220px 1fr", gap: 12 }}>
                        <Form.Item label="Type" name="type" rules={[{ required: true }]}>
                            <Select options={TYPE_OPTIONS} placeholder="Select type" />
                        </Form.Item>

                        <Form.Item label="Date range" name="range" rules={[{ required: true }]}>
                            <RangePicker style={{ width: "100%" }} />
                        </Form.Item>
                    </div>

                    <Form.Item label="Reason" name="reason">
                        <Input.TextArea rows={3} placeholder="Optional" />
                    </Form.Item>

                    <Button type="primary" loading={creating} onClick={onCreate}>
                        Submit request
                    </Button>
                </Form>
            </Card>

            <Card title="Requests">
                <Table
                    rowKey="id"
                    loading={loading}
                    dataSource={rows}
                    columns={columns}
                    pagination={{ pageSize: 8 }}
                />
            </Card>
        </div>
    );
}