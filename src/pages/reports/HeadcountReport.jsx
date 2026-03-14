import React, { useEffect, useState } from "react";
import { Table, message } from "antd";
import http from "../../api/http";

export default function HeadcountReport() {
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(false);

    const load = async () => {
        setLoading(true);
        try {
            const res = await http.get("/api/reports/headcount");
            setRows(res.data || []);
        } catch {
            message.error("Load report failed");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, []);

    return (
        <div>
            <div style={{ fontWeight: 700, marginBottom: 12 }}>Headcount Report</div>

            <Table
                rowKey="departmentName"
                loading={loading}
                dataSource={rows}
                columns={[
                    { title: "Department", dataIndex: "departmentName" },
                    { title: "Total", dataIndex: "total", width: 120 },
                ]}
            />
        </div>
    );
}