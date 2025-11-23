import React, { useState } from "react";
import { useQuery, useMutation } from "@apollo/client";
import styled from "styled-components";
import {
  GET_ALL_ORDERS,
  UPDATE_ORDER_STATUS,
} from "../../graphql/Queries/adminOrderQueries";
import Loading from "../../assets/mui/Loading";
import placeholderImg from "../../assets/items/nike-dunk-low-unc.png";

const STATUS_COLORS = {
  placed: "#2563eb",
  processing: "#059669",
  packed: "#f59e0b",
  shipped: "#06b6d4",
  delivered: "#10b981",
  cancelled: "#ef4444",
};

const AdminOrders = () => {
  const { loading, error, data, refetch } = useQuery(GET_ALL_ORDERS, {
    fetchPolicy: "network-only",
  });
  const [updateStatus] = useMutation(UPDATE_ORDER_STATUS);
  const [activeOrder, setActiveOrder] = useState(null);

  if (loading) return <Loading />;
  if (error) return <div>Error: {error.message}</div>;

  const orders = data?.getAllOrders || [];

  const groupOrderProducts = (orderProducts = []) => {
    const map = {};
    (orderProducts || []).forEach((p) => {
      const id = p.productId || p.id || p.product?.id || p._id;
      if (!map[id]) {
        map[id] = {
          productId: id,
          title: p.title || p.productId,
          image: p.image,
          brand: p.brand,
          color: Array.isArray(p.color) ? p.color : p.color ? [p.color] : [],
          productPrice: p.productPrice,
          sizes: Array.isArray(p.size) ? [...p.size] : [p.size],
        };
      } else {
        const sizes = Array.isArray(p.size) ? p.size : [p.size];
        map[id].sizes.push(...sizes);
      }
    });
    return Object.values(map).map((g) => ({
      ...g,
      sizes: Array.from(
        new Set((g.sizes || []).filter((s) => s !== undefined && s !== null))
      ),
    }));
  };
  const handleChange = async (orderId, status) => {
    try {
      await updateStatus({ variables: { orderId, status } });
      refetch();
    } catch (err) {
      console.error("Update status failed", err);
    }
  };

  return (
    <Wrapper>
      <TitleRow>
        <h2>Orders</h2>
        <small>{orders.length} orders</small>
      </TitleRow>

      {orders.length === 0 ? (
        <Empty>No orders yet</Empty>
      ) : (
        <Grid>
          {orders.map((o) => (
            <Card key={o.id} onClick={() => setActiveOrder(o)}>
              <CardHeader>
                <div>
                  <OrderId>{o.id}</OrderId>
                  <OrderMeta>
                    By:{" "}
                    {o.purchaser?.firstName ||
                      o.purchaser?.username ||
                      o.purchasedBy}
                    <div style={{ fontSize: 11, color: "#6b7280" }}>
                      {o.purchaser?.email}
                    </div>
                  </OrderMeta>
                </div>
                <RightHeader>
                  <PaymentTag>
                    {o.payment?.mode ? o.payment.mode.toUpperCase() : "COD"}
                    <small style={{ marginLeft: 6, opacity: 0.9 }}>
                      {o.payment?.status || "pending"}
                    </small>
                  </PaymentTag>
                  <StatusChip
                    style={{ background: STATUS_COLORS[o.status] || "#ccc" }}
                  >
                    {o.status}
                  </StatusChip>
                </RightHeader>
              </CardHeader>
              <CardBody>
                <ItemsList>
                  {groupOrderProducts(o.orderProducts)
                    .slice(0, 3)
                    .map((g) => (
                      <Item key={g.productId}>
                        <div
                          style={{
                            display: "flex",
                            gap: 8,
                            alignItems: "center",
                          }}
                        >
                          <img
                            src={g.image || placeholderImg}
                            alt={g.title}
                            onError={(e) => {
                              e.target.onerror = null;
                              e.target.src = placeholderImg;
                            }}
                            style={{
                              width: 64,
                              height: 64,
                              objectFit: "cover",
                              borderRadius: 8,
                            }}
                          />
                          <div>
                            <div style={{ fontWeight: 600 }}>{g.title}</div>
                            <small style={{ color: "#6b7280" }}>
                              {g.brand} •{" "}
                              {g.color && g.color.length ? g.color[0] : "-"}
                            </small>
                          </div>
                        </div>
                        <small>
                          sizes{" "}
                          {g.sizes && g.sizes.length ? g.sizes.join(", ") : "-"}{" "}
                          • ₹{g.productPrice}
                        </small>
                      </Item>
                    ))}
                </ItemsList>
              </CardBody>
              <CardFooter>
                <small>
                  Ordered:{" "}
                  {o.createdAt && !isNaN(new Date(o.createdAt).getTime())
                    ? new Date(o.createdAt).toLocaleString()
                    : "-"}
                </small>
                <select
                  value={o.status}
                  onChange={(e) => handleChange(o.id, e.target.value)}
                >
                  <option value="placed">placed</option>
                  <option value="processing">processing</option>
                  <option value="packed">packed</option>
                  <option value="shipped">shipped</option>
                  <option value="delivered">delivered</option>
                  <option value="cancelled">cancelled</option>
                </select>
              </CardFooter>
            </Card>
          ))}
        </Grid>
      )}

      {/* modal-like details */}
      {activeOrder && (
        <Modal onClick={() => setActiveOrder(null)}>
          <ModalCard onClick={(e) => e.stopPropagation()}>
            <ModalHeader>
              <h3>Order {activeOrder.id}</h3>
              <small>By: {activeOrder.purchasedBy}</small>
            </ModalHeader>
            <ModalBody>
              <h4>Customer</h4>
              <div>
                <strong>
                  {activeOrder.purchaser?.firstName ||
                    activeOrder.purchaser?.username}
                </strong>
                <div style={{ color: "#6b7280" }}>
                  {activeOrder.purchaser?.email}
                </div>
                <div style={{ color: "#6b7280" }}>
                  Phone:{" "}
                  {activeOrder.purchaser?.shippingAddress?.phoneNumber || "-"}
                </div>
              </div>
              <h4 style={{ marginTop: 12 }}>Items</h4>
              <div>
                {groupOrderProducts(activeOrder.orderProducts).map((g) => (
                  <div
                    key={g.productId}
                    style={{
                      display: "flex",
                      gap: 12,
                      alignItems: "center",
                      marginBottom: 8,
                    }}
                  >
                    <img
                      src={g.image || placeholderImg}
                      alt={g.title}
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = placeholderImg;
                      }}
                      style={{
                        width: 96,
                        height: 96,
                        objectFit: "cover",
                        borderRadius: 8,
                      }}
                    />
                    <div>
                      <div style={{ fontWeight: 700 }}>{g.title}</div>
                      <div style={{ color: "#6b7280" }}>
                        {g.brand} •{" "}
                        {g.color && g.color.length ? g.color.join(", ") : "-"}
                      </div>
                      <div>
                        Sizes:{" "}
                        {g.sizes && g.sizes.length ? g.sizes.join(", ") : "-"} •
                        ₹{g.productPrice}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <h4>Timeline</h4>
              <small>
                Created:{" "}
                {activeOrder.createdAt
                  ? new Date(activeOrder.createdAt).toLocaleString()
                  : "-"}
              </small>
            </ModalBody>
            <ModalFooter>
              <CloseBtn onClick={() => setActiveOrder(null)}>Close</CloseBtn>
            </ModalFooter>
          </ModalCard>
        </Modal>
      )}
    </Wrapper>
  );
};

export default AdminOrders;

const Wrapper = styled.div`
  padding: 1rem 2rem;
`;
const TitleRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 12px;
`;
const Empty = styled.div`
  color: #6b7280;
  padding: 2rem;
  text-align: center;
`;
const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
`;
const Card = styled.div`
  background: #fff;
  border-radius: 10px;
  padding: 12px;
  box-shadow: 0 6px 18px rgba(29, 35, 47, 0.06);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
`;
const CardHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
`;
const RightHeader = styled.div`
  display: flex;
  gap: 10px;
  align-items: center;
`;
const PaymentTag = styled.div`
  background: #f3f4f6;
  color: #111827;
  padding: 6px 10px;
  border-radius: 8px;
  font-weight: 600;
  display: flex;
  align-items: center;
  small {
    margin-left: 6px;
    font-weight: 500;
  }
`;
const CardBody = styled.div`
  margin-top: 8px;
`;
const CardFooter = styled.div`
  margin-top: 8px;
  display: flex;
  justify-content: space-between;
  align-items: center;
`;
const OrderId = styled.div`
  font-weight: 600;
`;
const OrderMeta = styled.div`
  color: #6b7280;
  font-size: 12px;
`;
const StatusChip = styled.div`
  color: #fff;
  padding: 6px 10px;
  border-radius: 999px;
  text-transform: capitalize;
  font-weight: 600;
`;
const ItemsList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;
const Item = styled.div`
  display: flex;
  justify-content: space-between;
  small {
    color: #6b7280;
  }
`;

/* Modal styles */
const Modal = styled.div`
  position: fixed;
  inset: 0;
  background: rgba(11, 15, 28, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
`;
const ModalCard = styled.div`
  width: 720px;
  max-width: 95%;
  background: #fff;
  border-radius: 12px;
  padding: 16px;
`;
const ModalHeader = styled.div``;
const ModalBody = styled.div`
  margin-top: 8px;
`;
const ModalFooter = styled.div`
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
`;
const CloseBtn = styled.button`
  background: #ef4444;
  color: #fff;
  border: none;
  padding: 8px 12px;
  border-radius: 8px;
`;
