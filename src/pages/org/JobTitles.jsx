import React, { useEffect, useState } from "react";
import { Form, Input, Button, Table, message, Switch, Space } from "antd";
import http from "../../api/http";

function genCode(name) {
    return (
        name
            .trim()
            .toUpperCase()
            .replace(/[^A-Z0-9]+/g, "_")
            .replace(/^_+|_+$/g, "")
            .slice(0, 30) || "TITLE"
    );
}

export default function JobTitles() {
    const [form] = Form.useForm();
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(false);
    const [creating, setCreating] = useState(false);

    const load = async () => {
        setLoading(true);
        try {
            const res = await http.get("/api/org/job-titles");
            setRows(res.data || []);
        } catch {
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
            const name = values.name.trim();
            await http.post("/api/org/job-titles", {
                code: genCode(name),
                name,
                active: true,
            });

            message.success("Created job title");
            form.resetFields();
            load();
        } catch (e) {
            const msg = e?.response?.data?.message || "Create failed (check permission: HR/Admin)";
            message.error(msg);
        } finally {
            setCreating(false);
        }
    };

    const onToggleActive = async (row, checked) => {
        try {
            await http.put(`/api/org/job-titles/${row.id}`, {
                code: row.code,
                name: row.name,
                active: checked,
            });
            message.success("Updated");
            load();
        } catch {
            message.error("Update failed");
        }
    };

    return (
        <div>
            <div style={{ fontWeight: 700, marginBottom: 12 }}>Job Titles</div>

            <Form form={form} layout="inline" onFinish={onCreate} style={{ marginBottom: 12 }}>
                <Form.Item name="name" rules={[{ required: true, message: "Job title is required" }]}>
                    <Input placeholder="e.g. DevOps Engineer" style={{ width: 320 }} />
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
                    { title: "Code", dataIndex: "code", width: 180 },
                    { title: "Name", dataIndex: "name" },
                    {
                        title: "Active",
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