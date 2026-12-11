# Portal overview

The Radiant portal lets you review genomic cases, explore and interpret their variants, and access their files.

## Portal concepts {/* #concepts */}

### Networks {/* #networks */}

The portal is split into networks. A network is a private data space: its data is invisible from the other networks.

Each network brings together:

- organizations, the institutions that take part in the network, such as a hospital or a laboratory;
- members, the people who have an account in the network. Their roles can be limited to some organizations;
- an administration area, where the network's administrators manage members, roles and organizations.

```mermaid
flowchart LR
  subgraph A["Network A"]
    direction TB
    A1["Organizations<br/>Members and roles<br/>Administration"] ~~~ A2[("Data")]
  end
  subgraph B["Network B"]
    direction TB
    B1["Organizations<br/>Members and roles<br/>Administration"] ~~~ B2[("Data")]
  end
  A x-- "No shared data" --x B
```

You only see the data of the networks you are a member of. The name of the network you are viewing shows at the top left, next to the logo. To move from one network to another, see [Switch network](./getting-started/navigate.md#switch-network).

### The data {/* #data */}

In a network, the data is organized around patients and their cases.

- A patient is a person whose genome is analyzed. A patient can have several cases.
- A case groups the analyses done for one patient, the proband. A case is germline, germline family or somatic.
- A germline family case also includes relatives of the proband, such as the parents.
- Each patient of the case has one or more sequencings.
- A sequencing produces variants, SNV or CNV, and files.

```mermaid
flowchart TD
  P["Patient (proband)"] --> C["Case<br/>germline, germline family or somatic"]
  C --> S1["Sequencing of the proband"]
  C -.-> S2["Sequencings of the relatives<br/>germline family case"]
  S1 --> V["Variants<br/>SNV and CNV"]
  S1 --> F["Files"]
  S2 -.-> V
  S2 -.-> F
```

You interpret a variant in the context of a case: the same variant can be interpreted differently from one case to another.

## What you find there {/* #what-you-find */}

| Section | Content |
|---|---|
| **Cases** | The cases you have access to. Each case gives access to its variants, SNV and CNV, and to its files. This is the portal's home page. |
| **File Archive** | The files produced by the analyses, across all cases. |
| **Admin** | The management of the network's members, roles and organizations. Visible to administrators only. |

## See also {/* #see-also */}

- [Sign in and sign out](./getting-started/sign-in.md)
- [Navigate the portal](./getting-started/navigate.md)
