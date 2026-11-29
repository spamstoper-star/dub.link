import { QRFREAKS_EMAIL_ICON, QRFREAKS_NAME } from "@dub/utils";
import { Column, Img, Row } from "@react-email/components";

export function EmailBrand() {
  return (
    <Row style={{ width: "auto" }}>
      <Column style={{ paddingRight: 8 }}>
        <Img src={QRFREAKS_EMAIL_ICON} width="32" height="32" alt="" />
      </Column>
      <Column style={{ color: "#141414", fontSize: 18, fontWeight: 700 }}>
        {QRFREAKS_NAME}
      </Column>
    </Row>
  );
}
