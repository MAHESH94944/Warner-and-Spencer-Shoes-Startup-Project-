import React from "react";
import styled from "styled-components";
import HistoryItems from "./HistoryItems";

const OrderComponent = ({
  datePurchased,
  orderProducts,
  id,
  status,
  statusHistory,
  payment,
}) => {
  return (
    <>
      <Wrapper>
        <OrderHeader>
          <div>
            <OrderTitle>ORDER ({id}) :</OrderTitle>
            <PaymentInfo>
              Payment: {payment?.mode ? payment.mode.toUpperCase() : "COD"} —{" "}
              {payment?.status || "pending"}
            </PaymentInfo>
          </div>
          <StatusBadge>{status ? status.toUpperCase() : "PLACED"}</StatusBadge>
        </OrderHeader>
        {statusHistory && statusHistory.length > 0 && (
          <HistoryBox>
            <h4>Order timeline</h4>
            <Timeline>
              {statusHistory.map((s, idx) => (
                <TimelineItem key={idx}>
                  <strong>{s.status}</strong>
                  <div>{s.note}</div>
                  <small>
                    {s.updatedAt && !isNaN(new Date(s.updatedAt).getTime())
                      ? new Date(s.updatedAt).toLocaleString()
                      : "-"}
                  </small>
                </TimelineItem>
              ))}
            </Timeline>
          </HistoryBox>
        )}
        {orderProducts.flatMap((c, index) => {
          return (
            <HistoryItems key={index} {...c} datePurchased={datePurchased} />
          );
        })}
      </Wrapper>
    </>
  );
};

export default OrderComponent;

const Wrapper = styled.div`
  margin-bottom: 1rem;
`;

const OrderTitle = styled.h2`
  color: var(--clr-primary-2);
`;

const OrderHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
`;

const StatusBadge = styled.div`
  background: #111;
  color: #fff;
  padding: 6px 10px;
  border-radius: 6px;
  font-weight: 700;
`;

const HistoryBox = styled.div`
  background: #fafafa;
  padding: 8px;
  border-radius: 8px;
  margin-bottom: 8px;
`;

const Timeline = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const TimelineItem = styled.div`
  border-left: 2px solid #eee;
  padding-left: 8px;
`;

const PaymentInfo = styled.div`
  color: #6b7280;
  font-size: 13px;
  margin-top: 4px;
`;
