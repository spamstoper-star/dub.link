import { EmailBrand } from "../components/email-brand";
import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Section,
  Tailwind,
  Text,
} from "@react-email/components";
import { Footer } from "../components/footer";

export default function IntegrationInstalled({
  email = "panic@thedis.co",
  workspace = {
    name: "Acme, Inc",
    slug: "acme",
  },
  integration = {
    name: "Slack",
    slug: "slack",
  },
}: {
  email: string;
  workspace: {
    name: string;
    slug: string;
  };
  integration: {
    name: string;
    slug: string;
  };
}) {
  return (
    <Html>
      <Head />
      <Preview>An integration has been added to your workspace</Preview>
      <Tailwind>
        <Body className="mx-auto my-auto bg-white font-sans">
          <Container className="mx-auto my-10 max-w-[600px] rounded border border-solid border-neutral-200 px-10 py-5">
            <Section className="mt-8">
              <EmailBrand />
            </Section>
            <Heading className="mx-0 my-7 p-0 text-lg font-medium text-black">
              An integration has been added to your workspace
            </Heading>
            <Text className="text-sm leading-6 text-black">
              The <strong>{integration.name}</strong> integration has been added
              to your workspace {workspace.name} on QRfreaks.
            </Text>
            <Section className="mb-8 mt-8">
              <Link
                className="rounded-lg bg-[#ff4a03] px-6 py-3 text-center text-[12px] font-semibold text-[#141414] no-underline"
                href={`https://app.dub.co/${workspace.slug}/settings/integrations/${integration.slug}`}
              >
                View installed integration
              </Link>
            </Section>
            <Footer email={email} />
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}
