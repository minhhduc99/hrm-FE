import React, { useEffect, useState } from "react";
import { Form, Input, Button, Table, message, Switch, Space } from "antd";
import http from "../../api/http";

export default function Departments() {
    const [form] = Form.useForm();
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(false);
    const [creating, setCreating] = useState(false);

    const load = async () => {
        setLoading(true);
        try {
            const res = await http.get("/api/org/departments");
            setRows(res.data || []);
        } catch (e) {
            message.error("Load failed");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, []);

    const onCreate = async (values) => {
        setCreating(true);
        try {
            const payload = {
                code: values.code.trim().toUpperCase(),
                name: values.name.trim(),
                active: true,
            };

            await http.post("/api/org/departments", payload);
            message.success("Created department");
            form.resetFields();
            load();
        } catch (e) {
            // Nếu BE trả message, show ra
            const msg = e?.response?.data?.message || "Create failed (check permission: HR/Admin)";
            message.error(msg);
        } finally {
            setCreating(false);
        }
    };

    const onToggleActive = async (row, checked) => {
        try {
            await http.put(`/api/org/departments/${row.id}`, {
                code: row.code,
                name: row.name,
                active: checked,
            });
            message.success("Updated");
            load();
        } catch (e) {
            message.error("Update failed");
        }
    };

    return (
        <div>
            <div style={{ fontWeight: 700, marginBottom: 12 }}>Departments</div>

            <Form form={form} layout="inline" onFinish={onCreate} style={{ marginBottom: 12 }}>
                <Form.Item
                    name="code"
                    rules={[
                        { required: true, message: "Code is required" },
                        { max: 30, message: "Max 30 chars" },
                    ]}
                >
                    <Input placeholder="Code (e.g. IT)" style={{ width: 180 }} />
                </Form.Item>

                <Form.Item
                    name="name"
                    rules={[
                        { required: true, message: "Department name is required" },
                        { max: 120, message: "Max 120 chars" },
                    ]}
                >
                    <Input placeholder="Name (e.g. Information Technology)" style={{ width: 320 }} />
                </Form.Item>

                <Button type="primary" htmlType="submit" loading={creating}>
                    Add
                </Button>
            </Form>

            <Table
                rowKey="id"
                loading={loading}
                dataSource={rows}
                pagination={{ pageSize: 8 }}
                columns={[
                    { title: "ID", dataIndex: "id", width: 80 },
                    { title: "Code", dataIndex: "code", width: 140 },
                    { title: "Name", dataIndex: "name" },
                    {
                        title: "Active",
                        dataIndex: "active",
                        width: 120,
                        render: (_, row) => (
                            <Space>
                                <Switch checked={!!row.active} onChange={(checked) => onToggleActive(row, checked)} />
                            </Space>
                        ),
                    },
                ]}
            />
        </div>
    );
}