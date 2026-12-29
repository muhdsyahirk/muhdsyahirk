# Designing & Configuring a Secure Network

_7 min read · January 17, 2025 · by Muhd Syahir_

---

## Entry Log

![Network](./img/proj-net-con/Network.webp)

In this mini-blog, I'll show you how my group designed and built a network for **Upcare Clinic**, a (fictional) 2-storey clinic. This was our group project for the Networking Concepts & Practices course, and we simulated the whole thing in **GNS3**.

A clinic handles patient records, so the network needs to be:

- **Segmented**: patients on the lounge Wi-Fi should never be able to reach the health record server.
- **Reliable**: if one router dies, the clinic can't just stop working.
- **Affordable**: it's a clinic, not a bank.

---

## The Building

The clinic has 5 areas spread across 2 floors:

| Level | Department            | Main Devices                        |
| ----- | --------------------- | ----------------------------------- |
| 1     | Medical               | PCs, printer, VoIP, WAP             |
| 1     | Patient Care & Lounge | PCs, printer, WAP (patient Wi-Fi)   |
| 2     | Administrative        | PCs, printer, VoIP, WAP             |
| 2     | IT & Support          | PCs, printer, VoIP, WAP             |
| 2     | Server Room           | 2 routers, core switches, 3 servers |

Each department gets its own access switch, and everything connects back to the server room.

![Logical Design](./img/proj-net-con/logical.webp)

---

## VLAN Segmentation

Instead of one big flat network, we split it by department and by function:

| VLAN | Name            | Subnet          | Purpose                                 |
| ---- | --------------- | --------------- | --------------------------------------- |
| 5    | VOIP            | 192.168.5.0/24  | VoIP phones in every department         |
| 7    | MANAGEMENT      | 192.168.7.0/24  | Configuring network devices only        |
| 10   | ADMIN           | 192.168.10.0/28 | Admin department + Admin server         |
| 20   | IT-SUPPORT      | 192.168.20.0/24 | IT department + Web server              |
| 30   | HEALTH-SERVICES | 192.168.30.0/24 | Medical & Lounge + Health Record server |
| 40   | WAP             | 192.168.40.0/22 | Wireless / BYOD                         |
| 99   | NATIVE          | 192.168.99.0/24 | Native VLAN for trunks                  |

A few things worth explaining:

- **VLAN 40 is a /22** (1,022 usable IPs) because each WAP has to handle at least 30 phones, and visitors' devices add up fast.
- **ADMIN is a /28** (14 usable IPs) because the department is small, so there's no point wasting a whole /24.
- **VoIP gets its own VLAN** so we can prioritise voice traffic with **QoS** and keep calls from breaking up.
- **The MANAGEMENT VLAN is isolated.** If you try to ping it from a normal PC, it fails, and that's exactly what we want.

PCs get their IPs from **DHCP**, while printers and servers use **static IPs** so they never move around.

---

## Inter-VLAN Routing (Router-on-a-Stick)

VLANs can't talk to each other by themselves, so we used **router-on-a-stick**: one physical router interface split into sub-interfaces, one per VLAN. Here's roughly what it looks like for the ADMIN VLAN:

```bash
interface g1/0.10
 encapsulation dot1Q 10
 ip address 192.168.10.1 255.255.255.240
```

We repeated this for every VLAN.

---

## Redundancy with HSRP

With only one router, the whole clinic goes offline when it dies. So we used two routers, **R1-MAIN** and **R2-BACKUP**, running **HSRP** (Hot Standby Router Protocol).

Both routers share one **virtual IP**, and that's what the PCs use as their default gateway. For example, in the ADMIN VLAN:

| Device          | IP            |
| --------------- | ------------- |
| R1-MAIN         | 192.168.10.1  |
| R2-BACKUP       | 192.168.10.13 |
| Virtual gateway | 192.168.10.14 |

```bash
interface g1/0.10
 standby 10 ip 192.168.10.14
 standby 10 priority 110
 standby 10 preempt
```

R1 has the higher priority, so it's the **active** router and R2 waits on **standby**. If R1 stops sending Hello messages, R2 takes over the virtual IP and MAC, and the PCs don't even notice.

We tested it by literally deleting R1-MAIN in GNS3 while pinging between departments. The ping kept going. Then we removed R1-MAIN **and** the core switch at the same time, and it still worked.

![Redundancy Demo](./img/proj-net-con/hsrp.webp)

---

## EtherChannel (LACP)

Between the core and distribution switches, we bundled multiple physical links into one logical link using **EtherChannel** with **LACP**:

```bash
interface range g0/1 - 2
 channel-group 1 mode active
```

Why bother?

- **More bandwidth** without buying faster (and more expensive) links
- **Load balancing** across the links
- If one cable dies, the channel stays up and **the topology doesn't change**

---

## Wireless

We placed **4 WAPs**, one per department (except the server room). All of them sit in **VLAN 40**, so wireless devices are separated from the wired network where the sensitive stuff lives.

---

## Security Basics

On top of the segmentation, we also:

- Set usernames, secrets and enable secrets on every router and switch
- Added a firewall at the edge
- Kept the management VLAN unreachable from user VLANs

---

## How Much Does It Cost?

We also compared brands for every device and picked the best value for a clinic:

| Item       | Choice                      | Qty | Total (RM)  |
| ---------- | --------------------------- | --- | ----------- |
| Router     | TP-Link TL-ER7206           | 2   | 2,198       |
| Switch     | Ubiquiti USW-Lite-8-PoE     | 7   | 4,291       |
| WAP        | Ubiquiti U6-Lite            | 4   | 2,200       |
| Desktop PC | Dell Inspiron Small Desktop | 14  | 33,586      |
| Monitor    | Dell P2422H                 | 14  | 9,646       |
| Printer    | HP OfficeJet Pro 8120       | 4   | 4,388       |
| VoIP Phone | Yealink SIP-T30P            | 2   | 476         |
| Server     | Dell PowerEdge T40          | 3   | 10,797      |
| Firewall   | Ubiquiti USG                | 2   | 2,722       |
| **Total**  |                             |     | **~70,304** |

We went with Ubiquiti for the switches and WAPs because the switch supports **PoE**, which powers the WAPs and VoIP phones directly through the cable. Fewer power adapters, cleaner setup.

---

## Session Terminated

From this project, I learned how to:

- plan VLANs and subnet sizes based on real needs (VLSM)
- set up inter-VLAN routing with router-on-a-stick
- build gateway redundancy with HSRP and actually test failover
- bundle links with EtherChannel (LACP)
- isolate a management network
- think about cost, not just tech

Thank you for reading and see you next time!
