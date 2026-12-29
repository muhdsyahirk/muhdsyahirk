# NetMon: Network Monitoring System & Analysis

_7 min read · December 25, 2025 · by Muhd Syahir_

---

## Entry Log

![NetMon](./img/proj-netmon/main-window.png)

In this mini-blog, I'll talk about **NetMon**, the network monitoring tool I built for my Final Year Project.

The idea is simple. Tools like Wireshark are powerful, but if you're not a network person, opening one feels like staring at the Matrix. Tools like Nagios and Zabbix are great too, but they need serious setup. So I wanted something in between:

- shows what's happening on your network in real time
- tells you when something suspicious is going on
- tells you **what to do about it**, in non-technical way

It's built in **Python** with **Scapy** (packets), **PySide6** (GUI) and **PyQtGraph** (graph), and it runs on Windows.

**GitHub:** https://github.com/muhdsyahirk/NetMon

---

## Picking an Interface

On Windows, Scapy gives you ugly interface names like `\Device\NPF_{GUID}` because it goes through the Npcap driver. Nobody knows which one is their Wi-Fi. So I used **psutil** to match each interface's MAC address with Scapy, which gives you friendly names like "Wi-Fi" and "Ethernet".

![Interface Selection](./img/proj-netmon/interface-select.webp)

You also choose a **network size** (subnet). The options change based on the network you're on, so on a /17 network you get /17 down to /28. This matters later for host discovery, because scanning a /17 takes a lot longer than a /24.

---

## Packet Capture

Click **Start** and NetMon starts sniffing. Every packet shows as `source → destination`, labelled:

- `INT` if the IP is inside your network
- `EXT` if it's outside

If a device is saved in the database, you see its name (like "Syahir's Laptop") instead of an IP.

![Capture](./img/proj-netmon/capture.webp)

Click any packet to see its details, layer by layer:

![Packet Details](./img/proj-netmon/packet-details.png)

Two problems I had to solve here:

- **The GUI kept freezing.** Capturing packets and updating the UI on the same thread is a bad idea. I moved capture to its own thread and used PySide6 **signals and slots** to send packets to the UI.
- **Too many packets = lag.** The UI only shows the latest **50 packets**. Every packet still gets written to a `.pcap` file in the `Pocket-NetMon` folder (a new file every 5,000 packets), so you can open it in Wireshark later.

There's also a live graph of packets per second, so a traffic spike is easy to spot:

![Traffic Graph](./img/proj-netmon/traffic-graph.png)

---

## Host Discovery

Click **Scan**, and NetMon sends **ARP "who-has"** broadcasts across the subnet you picked. Every device that replies gets listed with its IP, MAC and vendor (using **mac-vendor-lookup**).

![Host Discovery](./img/proj-netmon/host-discovery.png)

Click a device and you can:

- **give it a name** (saved in SQLite, keyed by MAC address)
- run a **security check**: a quick TCP SYN scan of risky ports (21, 22, 23, 25, 445 and 3389)
- **disconnect** it, which opens your router's admin page so only the person with the router password can kick devices out

![Security Check](./img/proj-netmon/security-check.png)

---

## The Alerts

This is the part I like most. NetMon watches the traffic and raises an alert when it sees these patterns:

| Alert                  | Severity | How it's detected                                             |
| ---------------------- | -------- | ------------------------------------------------------------- |
| New Device             | INFO     | A MAC that isn't in the database requests an IP from DHCP     |
| Known Device Connected | INFO     | A saved device joins the network                              |
| Host Scan              | WARNING  | One host sends ARP "who-has" to too many IPs in a short time  |
| Port Scan              | WARNING  | One host sends TCP SYN packets to 30+ ports within 5 seconds  |
| Malformed Packet       | WARNING  | Weird packets, like TCP with no flags or UDP with zero length |
| MAC Spoofing           | WARNING  | One MAC address answers from more than one IP                 |
| Open Ports             | WARNING  | A security check finds open ports                             |
| DHCP Starvation        | CRITICAL | 10+ DHCP requests within 5 seconds                            |

The host scan threshold isn't fixed. It scales with the subnet size, because scanning a /22 naturally hits way more IPs than scanning a /28. For example, on a /24 it triggers at 239+ IPs within 8 seconds.

Every alert pops up as a **desktop notification** (using **plyer**) and shows up in the Alert panel:

![Alerts](./img/proj-netmon/alerts.webp)

Click an alert and you get the time, the evidence, the attacker's details (when there are any), and a suggestion like "If unknown, disconnect the device from the network". That last part is the whole point for non-technical users.

![Port Scan Alert](./img/proj-netmon/alert-port-scan.png)

---

## Testing It

To test the detections, I simulated each attack from a Kali Linux laptop with an Alfa wireless adapter, against my own home network:

- a host scan across the subnet: caught (**670+ hosts in under 12 seconds**)
- a TCP SYN scan on one host: caught (**30 ports in 0.49 seconds**)
- a DHCP starvation flood: caught (**130 requests in 1.34 seconds**)
- the Alfa adapter joining the network as a new device: caught

![DHCP Starvation Alert](./img/proj-netmon/alert-dhcp-starvation.webp)

I also wrote MAC spoofing detection (one MAC showing up with multiple IPs during a host scan), but I couldn't test it properly because my Alfa adapter (AWUS036ACS) doesn't support changing its MAC address. RIP.

---

## Session Terminated

From this project, I learned how to:

- capture and dissect packets with Scapy
- deal with Scapy's quirks on Windows (Npcap, interface names)
- use threads and signals/slots to keep a GUI from freezing
- write rule-based detections for ARP scans, SYN scans and DHCP starvation
- test my own detections by attacking my own network

It's not perfect. The detections are rule-based, so anything not on the list gets through, and I only tested it properly on Windows. If I ever come back to it, I'd add detection for ARP spoofing / MITM and DNS spoofing, try anomaly detection with machine learning, and maybe add automatic blocking.

Thank you for reading and see you next time!
