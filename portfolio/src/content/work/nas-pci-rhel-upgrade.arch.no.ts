import type { ArchText } from "@/lib/arch-text";

const text: ArchText = {
  groups: {
    pci: "PCI-DSS-perimeter",
  },
  nodes: {
    ad: {
      label: "Kundens AD-domene",
      role: "Windows Active Directory for PCI",
      why: "Den betrodde identitetskilden for kortholdermiljøet. Det nye IPA-laget stoler direkte på den i stedet for å synkronisere passord.",
    },
    "ipa-old": {
      label: "IPA på RHEL7 (gammel)",
      role: "Forrige autentiseringslag",
      why: "Passordsynkroniseringen hadde problemer med avvik og kjørte på en vert ingen ville oppgradere. Den ble erstattet, ikke lappet.",
    },
    "ipa-new": {
      label: "IPA på RHEL9 (AD-trust)",
      role: "Autentisering og SSO mot vertene",
      why: "Bygd på nytt, med AD-trust i stedet for passordsynkronisering. Hendelser som skyldes avvik i passordene, forsvinner med denne endringen.",
    },
    jump: {
      label: "Jumphost (RSA 2FA)",
      role: "Eneste vei inn i kortholdersonen",
      why: "Alle interaktive økter går gjennom denne verten. RSA-tofaktor er påkrevd i dette leddet, og ingen får shell direkte på vertene.",
    },
    ansible: {
      label: "Ansible (CIS + OTel-utrulling)",
      role: "Konfigurasjonsstyring",
      why: "Styrte pipelinen for oppgradering vert for vert og utrullingen av OpenTelemetry-agenten til alle 150 verter. CIS-herdingen ligger i en rolle, så baselinen blir lagt på igjen etter hver in-place-oppgradering.",
    },
    fleet: {
      label: "~40 RHEL8-verter under PCI",
      role: "Arbeidslaster for kortholderdata",
      why: "Oppgradering in place fra RHEL7 til RHEL8, fordi det ikke fantes parallell infrastruktur. CIS-baselinen ble lagt på igjen per vert etter hver oppgradering, så revisjonssyklusen holdt seg intakt.",
    },
    otel: {
      label: "OpenTelemetry-agent",
      role: "Metrikker fra verter og Java",
      why: "Én agent på alle 150 verter, ikke bare de 40 under PCI. Det ga én utrulling og én vei for oppdateringer.",
    },
    sumologic: {
      role: "Sentral plattform for logger og metrikker",
      why: "All telemetri havner her som revisjonsspor. Tenable og Wazuh står ved siden av som resten av bevisrekken for PCI.",
    },
  },
  edges: {
    "ad>ipa-new": "tillit",
  },
};

export default text;
