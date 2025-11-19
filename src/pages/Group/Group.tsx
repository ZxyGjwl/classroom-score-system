import React, { useEffect, useState } from 'react';
import { Button, Card, Space, InputNumber, List, Tag, Modal, Input, App, Switch, Select, Row, Col } from 'antd';
import { PlusOutlined, TeamOutlined, DeleteOutlined, EditOutlined, UserOutlined, CrownOutlined, DragOutlined, UsergroupAddOutlined } from '@ant-design/icons';
import { DndContext, DragEndEvent, DragOverlay, DragStartEvent, closestCenter } from '@dnd-kit/core';
import { useStudentStore } from '../../stores/useStudentStore';
import { useGroupStore } from '../../stores/useGroupStore';
import { groupService } from '../../services/groupService';
import { scoreService } from '../../services/scoreService';
import { StudentCard } from '../../components/StudentCard/StudentCard';
import { ScoreButton } from '../../components/ScoreButton/ScoreButton';
import { PageTitle } from '../../components/PageTitle/PageTitle';

export const Group: React.FC = () => {
  const { message, modal } = App.useApp();
  const { students, loadStudents } = useStudentStore();
  const { groups, loadGroups, addGroup, deleteGroup, updateGroup } = useGroupStore();
  const [groupCount, setGroupCount] = useState(4);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<any>(null);
  const [groupName, setGroupName] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [scoreModalVisible, setScoreModalVisible] = useState(false);
  const [scoreGroup, setScoreGroup] = useState<any>(null);
  const [scoreReason, setScoreReason] = useState('');
  const [memberScoreModalVisible, setMemberScoreModalVisible] = useState(false);
  const [memberScoreGroup, setMemberScoreGroup] = useState<any>(null);
  const [memberScoreReason, setMemberScoreReason] = useState('');
  
  useEffect(() => {
    let mounted = true;
    
    const init = async () => {
      if (mounted) {
        await loadStudents();
        await loadGroups();
      }
    };
    
    init();
    
    return () => {
      mounted = false;
    };
  }, [loadStudents, loadGroups]);
  
  const handleAutoGroup = async (type: 'balanced' | 'random') => {
    try {
      const activeStudents = students.filter(s => s.status === 'active');
      if (activeStudents.length === 0) {
        message.warning('没有可分组的学生');
        return;
      }
      
      await groupService.clearAllGroups();
      
      let newGroups;
      if (type === 'balanced') {
        newGroups = await groupService.balancedGrouping(activeStudents, groupCount);
      } else {
        newGroups = await groupService.randomGrouping(activeStudents, groupCount);
      }
      
      await loadGroups();
      await loadStudents();
      message.success(`已创建 ${newGroups.length} 个小组`);
    } catch (error) {
      message.error('分组失败');
    }
  };
  
  const handleAddGroup = async () => {
    try {
      const group = await groupService.createGroup({ name: groupName || `第${groups.length + 1}组` });
      addGroup(group);
      setIsModalOpen(false);
      setGroupName('');
      message.success('小组已创建');
    } catch (error) {
      message.error('创建失败');
    }
  };
  
  const handleDeleteGroup = async (groupId: string) => {
    modal.confirm({
      title: '确认删除小组',
      content: '删除小组后，组内成员将变为未分组状态。确定要继续吗？',
      onOk: async () => {
        try {
          await groupService.deleteGroup(groupId);
          deleteGroup(groupId);
          await loadStudents();
          message.success('小组已删除');
        } catch (error) {
          message.error('删除失败');
        }
      },
    });
  };
  
  const handleClearAllGroups = async () => {
    modal.confirm({
      title: '确认清除所有分组',
      content: '将删除所有小组并重置学生分组状态。确定要继续吗？',
      onOk: async () => {
        try {
          await groupService.clearAllGroups();
          await loadGroups();
          await loadStudents();
          message.success('已清除所有分组');
        } catch (error) {
          message.error('操作失败');
        }
      },
    });
  };
  
  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };
  
  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    
    if (!over) return;
    
    const studentId = active.id as string;
    const targetGroupId = over.id as string;
    
    // 找到学生当前所在的组
    const student = students.find(s => s.id === studentId);
    const currentGroupId = student?.groupId;
    
    if (currentGroupId === targetGroupId) return;
    
    try {
      // 检查该学生是否是原小组的组长
      let wasLeader = false;
      if (currentGroupId) {
        const currentGroup = groups.find(g => g.id === currentGroupId);
        wasLeader = currentGroup?.leaderId === studentId;
      }
      
      if (currentGroupId) {
        // 从一个组移动到另一个组
        await groupService.transferMember(studentId, currentGroupId, targetGroupId);
        
        // 如果该学生是原小组的组长，取消组长状态
        if (wasLeader) {
          await groupService.updateGroup(currentGroupId, { leaderId: undefined });
          updateGroup(currentGroupId, { leaderId: undefined });
          message.info('该学生已从原小组移出，原小组组长已取消');
        }
      } else {
        // 从未分组添加到组
        await groupService.addMemberToGroup(targetGroupId, studentId);
      }
      
      await loadGroups();
      await loadStudents();
      message.success('学生已移动');
    } catch (error) {
      message.error('移动失败');
    }
  };
  
  const handleRemoveFromGroup = async (groupId: string, studentId: string) => {
    try {
      // 检查该学生是否是组长
      const group = groups.find(g => g.id === groupId);
      const wasLeader = group?.leaderId === studentId;
      
      await groupService.removeMemberFromGroup(groupId, studentId);
      
      // 如果移出的是组长，取消组长状态
      if (wasLeader) {
        await groupService.updateGroup(groupId, { leaderId: undefined });
        updateGroup(groupId, { leaderId: undefined });
        message.info('已移出组长，该小组组长已取消');
      } else {
        message.success('学生已移出小组');
      }
      
      await loadGroups();
      await loadStudents();
    } catch (error) {
      message.error('操作失败');
    }
  };
  
  const handleSetLeader = async (groupId: string, studentId: string) => {
    try {
      await groupService.updateGroup(groupId, { leaderId: studentId });
      updateGroup(groupId, { leaderId: studentId });
      message.success('组长已设置');
    } catch (error) {
      message.error('设置失败');
    }
  };
  
  const handleToggleIndependentScore = async (groupId: string, value: boolean) => {
    try {
      await groupService.updateGroup(groupId, { independentScore: value });
      updateGroup(groupId, { independentScore: value });
      message.success(value ? '已切换为独立积分模式' : '已切换为组员积分累加模式');
    } catch (error) {
      message.error('切换失败');
    }
  };
  
  const handleGroupScore = (group: any) => {
    if (!group.independentScore) {
      message.warning('该小组未开启独立积分模式，无法单独加减分');
      return;
    }
    setScoreGroup(group);
    setScoreModalVisible(true);
  };
  
  const handleApplyGroupScore = async (score: number) => {
    if (!scoreGroup) return;
    
    try {
      const currentScore = scoreGroup.currentScore || 0;
      const newScore = currentScore + score;
      
      // 独立积分模式下，只更新小组积分，不影响组员
      await groupService.updateGroup(scoreGroup.id, { 
        currentScore: newScore
      });
      updateGroup(scoreGroup.id, { currentScore: newScore });
      
      message.success('小组积分已更新');
      setScoreModalVisible(false);
      setScoreReason('');
      setScoreGroup(null);
      await loadGroups();
    } catch (error) {
      message.error('操作失败');
    }
  };
  
  const handleMemberScore = (group: any) => {
    const members = students.filter(s => group.memberIds.includes(s.id));
    if (members.length === 0) {
      message.warning('该小组没有成员');
      return;
    }
    setMemberScoreGroup(group);
    setMemberScoreModalVisible(true);
  };
  
  const handleApplyMemberScore = async (score: number) => {
    if (!memberScoreGroup) return;
    
    try {
      const members = students.filter(s => memberScoreGroup.memberIds.includes(s.id));
      
      // 给每个成员加减分（记录为小组积分类型）
      await scoreService.addGroupScore(
        memberScoreGroup.id,
        score * members.length, // 总分 = 每人得分 × 人数
        memberScoreReason || `小组${memberScoreGroup.name}全体加减分`,
        'teacher'
      );
      
      await loadStudents();
      await loadGroups();
      message.success(`已为 ${members.length} 名组员${score > 0 ? '加' : '减'}${Math.abs(score)}分`);
      setMemberScoreModalVisible(false);
      setMemberScoreReason('');
      setMemberScoreGroup(null);
    } catch (error) {
      message.error('操作失败');
    }
  };
  
  const ungroupedStudents = students.filter(s => s.status === 'active' && !s.groupId);
  
  const getGroupScore = (group: any) => {
    if (group.independentScore) {
      return group.currentScore || 0;
    } else {
      const members = students.filter(s => group.memberIds.includes(s.id));
      return members.reduce((sum, s) => sum + s.currentScore, 0);
    }
  };
  
  const activeStudent = activeId ? students.find(s => s.id === activeId) : null;
  
  return (
    <DndContext
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div>
        <PageTitle 
          icon={<UsergroupAddOutlined />}
          subtitle="创建和管理学习小组，支持拖拽分组"
          gradient="linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)"
        >
          小组管理系统
        </PageTitle>
        
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <Card>
            <Space wrap>
              <span>自动分组数量：</span>
              <InputNumber
                min={2}
                max={10}
                value={groupCount}
                onChange={(val) => setGroupCount(val || 4)}
              />
              <Button type="primary" onClick={() => handleAutoGroup('balanced')}>
                按积分均衡分组
              </Button>
              <Button onClick={() => handleAutoGroup('random')}>
                随机分组
              </Button>
              <Button icon={<PlusOutlined />} onClick={() => setIsModalOpen(true)}>
                手动创建小组
              </Button>
              <Button danger onClick={handleClearAllGroups}>
                清除所有分组
              </Button>
            </Space>
          </Card>
          
          {ungroupedStudents.length > 0 && (
            <Card title="未分组学生" size="small">
              <div style={{ color: '#999', marginBottom: 8 }}>
                提示：拖动学生卡片到小组区域即可添加到小组
              </div>
              <Row gutter={[8, 8]}>
                {ungroupedStudents.map(student => (
                  <Col key={student.id} span={6}>
                    <div
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = 'move';
                        setActiveId(student.id);
                      }}
                      style={{ cursor: 'move' }}
                    >
                      <StudentCard student={student} size="small" />
                    </div>
                  </Col>
                ))}
              </Row>
            </Card>
          )}
          
          <div>
            {groups.length === 0 ? (
              <Card>
                <div style={{ textAlign: 'center', padding: 40 }}>
                  <TeamOutlined style={{ fontSize: 64, color: '#ccc' }} />
                  <p style={{ marginTop: 16, color: '#999' }}>还没有创建小组，请先创建小组</p>
                </div>
              </Card>
            ) : (
              <Row gutter={[16, 16]}>
                {groups.map(group => {
                  const members = students.filter(s => group.memberIds.includes(s.id));
                  const totalScore = getGroupScore(group);
                  
                  return (
                    <Col key={group.id} xs={24} lg={12}>
                      <Card
                        title={
                          <Space>
                            <span style={{ 
                              display: 'inline-block',
                              width: 12,
                              height: 12,
                              borderRadius: '50%',
                              backgroundColor: group.color
                            }} />
                            {group.name}
                            {activeId && (
                              <Tag color="blue" style={{ marginLeft: 8 }}>拖拽到这里</Tag>
                            )}
                          </Space>
                        }
                        extra={
                          <Space>
                            <Button
                              type="text"
                              size="small"
                              icon={<EditOutlined />}
                              onClick={() => handleGroupScore(group)}
                              disabled={!group.independentScore}
                              title="小组独立加减分"
                            >
                              小组加减分
                            </Button>
                            <Button
                              type="text"
                              size="small"
                              icon={<TeamOutlined />}
                              onClick={() => handleMemberScore(group)}
                              style={{ color: '#52c41a' }}
                              title="给全组成员加减分"
                            >
                              成员加减分
                            </Button>
                            <Button
                              type="text"
                              danger
                              size="small"
                              icon={<DeleteOutlined />}
                              onClick={() => handleDeleteGroup(group.id)}
                            />
                          </Space>
                        }
                        style={{
                          minHeight: 200,
                          border: activeId ? '3px dashed #1890ff' : '1px solid #d9d9d9',
                          transition: 'all 0.3s',
                          position: 'relative'
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.currentTarget.style.backgroundColor = '#e6f7ff';
                          e.currentTarget.style.transform = 'scale(1.02)';
                        }}
                        onDragLeave={(e) => {
                          e.currentTarget.style.backgroundColor = '';
                          e.currentTarget.style.transform = '';
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.currentTarget.style.backgroundColor = '';
                          e.currentTarget.style.transform = '';
                          if (activeId) {
                            handleDragEnd({
                              active: { id: activeId } as any,
                              over: { id: group.id } as any,
                            } as DragEndEvent);
                          }
                        }}
                      >
                        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                          <div>
                            <Tag color="blue">成员: {members.length}人</Tag>
                            <Tag color="green">总积分: {totalScore}</Tag>
                            <Tag color="orange">
                              平均: {members.length > 0 ? (totalScore / members.length).toFixed(1) : 0}
                            </Tag>
                          </div>
                          
                          <div>
                            <Space>
                              <span>独立积分模式:</span>
                              <Switch
                                checked={group.independentScore}
                                onChange={(checked) => handleToggleIndependentScore(group.id, checked)}
                              />
                              {group.independentScore && (
                                <Tag color="purple">独立计算</Tag>
                              )}
                            </Space>
                          </div>
                          
                          {members.length > 0 && (
                            <>
                              <div>
                                <span style={{ fontWeight: 'bold' }}>设置组长:</span>
                                <Select
                                  style={{ width: '100%', marginTop: 8 }}
                                  placeholder="选择组长"
                                  value={group.leaderId}
                                  onChange={(value) => handleSetLeader(group.id, value)}
                                  allowClear
                                >
                                  {members.map(m => (
                                    <Select.Option key={m.id} value={m.id}>
                                      {m.name}
                                    </Select.Option>
                                  ))}
                                </Select>
                              </div>
                              
                              <List
                                size="small"
                                dataSource={members}
                                renderItem={student => (
                                  <div
                                    draggable
                                    onDragStart={(e) => {
                                      e.dataTransfer.effectAllowed = 'move';
                                      setActiveId(student.id);
                                    }}
                                    onDragEnd={() => setActiveId(null)}
                                    style={{ 
                                      cursor: 'move',
                                      transition: 'all 0.3s',
                                      backgroundColor: activeId === student.id ? '#e6f7ff' : 'transparent',
                                      borderRadius: '4px',
                                      padding: '4px',
                                      margin: '2px 0'
                                    }}
                                  >
                                    <List.Item
                                      actions={[
                                        <Button
                                          type="link"
                                          size="small"
                                          onClick={() => handleRemoveFromGroup(group.id, student.id)}
                                        >
                                          移出
                                        </Button>
                                      ]}
                                    >
                                      <List.Item.Meta
                                        avatar={
                                          <Space>
                                            <DragOutlined style={{ color: '#999', fontSize: 14, cursor: 'move' }} />
                                            {group.leaderId === student.id ? 
                                              <CrownOutlined style={{ color: '#faad14', fontSize: 18 }} /> : 
                                              <UserOutlined />
                                            }
                                          </Space>
                                        }
                                        title={
                                          <span>
                                            {student.name}
                                            {group.leaderId === student.id && (
                                              <Tag color="gold" style={{ marginLeft: 8 }}>组长</Tag>
                                            )}
                                          </span>
                                        }
                                        description={`积分: ${student.currentScore}`}
                                      />
                                    </List.Item>
                                  </div>
                                )}
                              />
                            </>
                          )}
                        </Space>
                      </Card>
                    </Col>
                  );
                })}
              </Row>
            )}
          </div>
        </Space>
        
        <Modal
          title="创建小组"
          open={isModalOpen}
          onOk={handleAddGroup}
          onCancel={() => {
            setIsModalOpen(false);
            setGroupName('');
          }}
        >
          <Input
            placeholder="请输入小组名称"
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
          />
        </Modal>
        
        <Modal
          title={`${scoreGroup?.name} - 独立加减分`}
          open={scoreModalVisible}
          onCancel={() => {
            setScoreModalVisible(false);
            setScoreReason('');
            setScoreGroup(null);
          }}
          footer={null}
        >
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            <div>
              <div>当前小组积分: <Tag color="blue" style={{ fontSize: 18 }}>{scoreGroup?.currentScore || 0}</Tag></div>
            </div>
            <ScoreButton onScoreChange={handleApplyGroupScore} />
            <Input.TextArea
              placeholder="请输入加减分原因（可选）"
              value={scoreReason}
              onChange={(e) => setScoreReason(e.target.value)}
              rows={3}
            />
          </Space>
        </Modal>
        
        <Modal
          title={`${memberScoreGroup?.name} - 全组成员加减分`}
          open={memberScoreModalVisible}
          onCancel={() => {
            setMemberScoreModalVisible(false);
            setMemberScoreReason('');
            setMemberScoreGroup(null);
          }}
          footer={null}
        >
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            <div>
              <div style={{ marginBottom: 8 }}>
                小组成员数: <Tag color="green" style={{ fontSize: 18 }}>
                  {students.filter(s => memberScoreGroup?.memberIds.includes(s.id)).length} 人
                </Tag>
              </div>
              <div style={{ fontSize: 13, color: '#999' }}>
                提示：将为所有组员同时加减分
              </div>
            </div>
            <ScoreButton onScoreChange={handleApplyMemberScore} />
            <Input.TextArea
              placeholder="请输入加减分原因（可选）"
              value={memberScoreReason}
              onChange={(e) => setMemberScoreReason(e.target.value)}
              rows={3}
            />
          </Space>
        </Modal>
      </div>
      
      <DragOverlay>
        {activeStudent ? <StudentCard student={activeStudent} size="small" /> : null}
      </DragOverlay>
    </DndContext>
  );
};
